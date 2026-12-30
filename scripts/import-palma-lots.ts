import 'dotenv/config'
import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'
import { usePrisma, disconnectPrisma } from '../server/utils/prisma'

const projects = new Map([
  ['dhjdilro_prcomercial', 'Puerto Madero'],
  ['dhjdilro_prlaensenadaa', 'Hacienda La Ensenada'],
  ['dhjdilro_app_puertopalmeras', 'Puerto Palmeras'],
  ['dhjdilro_appillary', 'Illary'],
])
const codes = new Map([['1', 'Puerto Madero'], ['6', 'Hacienda La Ensenada'], ['5', 'Puerto Palmeras'], ['8', 'Illary']])
const purchases = new Set<string>()
const key = (project: string, block: string, number: string) => project + ':' + (block + number).toUpperCase().replace(/MANZANA|LOTE|[\s-]/g, '').replace(/\d+/g, n => String(Number(n)))
const rows = []
let source = ''
let table = ''
const sql = process.argv[2]
if (!sql) throw new Error('Indica la ruta al respaldo de old_web.')
// Solo valores de las tablas conocidas, sin ejecutar SQL del respaldo.
for await (const line of createInterface({ input: createReadStream(sql), crlfDelay: Infinity })) {
  if (line.startsWith('-- Base de datos:')) {
    source = line.split('`')[1]!
    if (source === 'dhjdilro_prparacas') break
    table = ''
  }
  if (line.startsWith('INSERT INTO ')) table = line.split('`')[1]!
  if (!line.startsWith('(')) continue
  const project = projects.get(source)
  const interests = source === 'dhjdilro_administracion' && table === 'intereses_proyectos'
  if (!interests && (!project || !['lote', 'lotes'].includes(table))) continue
  const values = line.slice(1, -2).match(/'(?:\\.|[^'\\])*'|[^,\s]+/g)?.map(v => v.replace(/^'|'$/g, '')) ?? []
  if (interests) {
    const name = codes.get(values[2]!)
    if (name && /^\d{4}-/.test(values[8]!)) purchases.add(key(name, values[3]!, values[4]!))
    continue
  }
  const mvc = table === 'lotes'
  if (!project || values.length !== (mvc ? 15 : 12)) throw new Error('Fila inesperada en ' + source)
  const [block, number] = mvc ? [values[1], values[2]] : values[5]!.split('-')
  const status = mvc ? ['Disponible', 'Separado', 'Vendido'][Number(values[12])] : values[9]
  if (!block || !number || !status || !['Disponible', 'Separado', 'Vendido', 'Bloqueado'].includes(status)) throw new Error('Revisar ' + source + ' ' + values[0] + ' ' + values[5] + ' ' + status)
  const area = Number(values[mvc ? 3 : 6])
  const price = Number(values[mvc ? 4 : 8])
  const conflict = status === 'Disponible' && purchases.has(key(project, block, number))
  rows.push({ project, stage: mvc ? values[5]! : 'Única', block, number, area, price,
    sourceKey: source + ':' + values[0], inventoryStatus: status,
    review: conflict, coordinates: values[mvc ? 6 : 11] || null })
}
for (const project of projects.values()) {
  const all = rows.filter(l => l.project === project)
  const free = all.filter(l => l.inventoryStatus === 'Disponible')
  console.log(project, all.length, free.length, 'cruces', free.filter(l => l.review).length,
    'sin precio', free.filter(l => !l.price).length, 'sin área', free.filter(l => !l.area).length)
}
if (rows.length !== 937 || new Set(rows.map(l => [l.project, l.stage, l.block, l.number].join('|'))).size !== 937
  || rows.filter(l => l.inventoryStatus === 'Disponible').length !== 125 || !rows.some(l => l.review)) throw new Error('Revisar inventario antes de importar.')
if (process.argv.includes('--apply')) {
  const db = usePrisma()
  try {
    await db.$transaction(async tx => {
      const { id: companyId } = await tx.company.findFirstOrThrow({ where: { legalName: 'PALMA DEL RIO HOLDING INMOBILIARIA S.A.C.' } })
      const result = await tx.propertyLot.createMany({ data: rows.map(l => ({ ...l, companyId })), skipDuplicates: true })
      const where = { companyId, sourceKey: { in: rows.map(l => l.sourceKey) } }
      if (await tx.propertyLot.count({ where }) !== rows.length) throw new Error('Hay lotes en conflicto con el inventario existente.')
      console.log('Insertados', result.count, 'Seleccionables', await tx.propertyLot.count({ where: { ...where, inventoryStatus: 'Disponible', review: false, sale: null } }))
    })
  }
  finally { await disconnectPrisma() }
}
