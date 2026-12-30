import 'dotenv/config'
import { randomUUID } from 'node:crypto'
import { usePrisma, disconnectPrisma } from '../server/utils/prisma'
import type { Prisma } from '../server/generated/prisma/client'

const db = usePrisma()
const date = (offset: number) => new Date(new Date(Date.now() - 18000000).toISOString().slice(0, 10) + 'T15:00:00Z').getTime() + offset * 86400000
const on = (offset: number) => new Date(date(offset))
const names = 'Daniela Diego Luis Sandra Fernanda Carlos Valeria Pedro Estela Sergio Andrea Javier Marisol Laura Rosa Eduardo Lucía Raúl Carla Alberto'.split(' ')
const families = 'Quispe Cruz Rojas Alva Romero Ortiz Ramos Castillo Pérez Salas Chávez Flores Peña Vega García Díaz León Soto Suárez Santos Castillo Paredes Vargas Acosta Navarro Silva Campos Ruiz Zamora Torres Medina García Flores'.split(' ')
const buyers: Prisma.SaleBuyerCreateManyInput[] = []
const sales: Prisma.PropertySaleCreateManyInput[] = []
const contacts: Prisma.BuyerContactCreateManyInput[] = []
const contracts: Prisma.SaleContractCreateManyInput[] = []
const revisions: Prisma.ContractRevisionCreateManyInput[] = []
const payments: Prisma.SalePaymentCreateManyInput[] = []

async function run() {
  if (!['localhost','127.0.0.1'].includes(new URL(process.env.DATABASE_URL!).hostname) || process.env.NODE_ENV === 'production') throw Error('Solo para desarrollo local')
  const { id: companyId } = await db.company.findFirstOrThrow({ where: { active: true, legalName: 'PALMA DEL RIO HOLDING INMOBILIARIA S.A.C.' } })
  const actor = async (username: string, area: string) => (await db.user.findFirstOrThrow({ where: { username, active: true,
    employees: { some: { companyId, contracts: { some: { area } } } } } })).id
  const advisorId = await actor('vmendoza', 'Comercial')
  const legal = await actor('sofia.ruiz', 'Legal')
  const accounting = await actor('jorge.flores', 'Contabilidad')
  const stock = await db.propertyLot.findMany({ where: { companyId, sourceKey: { not: null }, review: false, sale: null }, orderBy: { sourceKey: 'asc' } })
  const history = stock.filter(l => ['Vendido','Separado'].includes(l.inventoryStatus))
  if (await db.saleBuyer.count({ where: { companyId, document: { startsWith: 'DEMO-' } } })) throw Error('Ya existe una carga de demostración.')
  if (history.length !== 810) throw Error('Inventario distinto al respaldo de 937 lotes')
  const leads = [...new Set(stock.map(l => l.project))].flatMap(p => stock.filter(l => l.project === p && l.inventoryStatus === 'Disponible').slice(0, 4))
  for (const [i,l] of [...history,...leads].entries()) {
    const id = randomUUID()
    const buyerId = randomUUID()
    const ref = 'DEMO-' + String(i+1).padStart(4,'0')
    const name = names[i%20] + ' ' + families[Math.floor(i/20)%33] + ' ' + families[(Math.floor(i/660)+i+7)%33] + ' · Demo'
    buyers.push({ id: buyerId, companyId, name, document: ref, phone: '00000' + ref.slice(-4) })
    const label = [l.project,'Etapa ' + l.stage,'Mz. ' + l.block,'Lt. ' + l.number].join(' · ')
    const sold = l.inventoryStatus === 'Vendido'
    const lead = l.inventoryStatus === 'Disponible'
    const offset = sold ? -(8 + (i * 17 % 280)) : -(1 + i % 6)
    const common = { buyerId, advisorId, lotId: l.id, project: l.project }
    contacts.push({ ...common, channel: 'WhatsApp', note: 'Consulta de disponibilidad y precio. ' + label, createdAt: on(offset-6) })
    contacts.push({ ...common, channel: 'Llamada', note: lead ? 'Interés en visita al proyecto. Coordinar horario.' : 'Se revisaron precio y modalidades de pago.', createdAt: on(offset-2), nextDate: lead ? on(i%8-3) : null })
    if (lead) continue
    contacts.push({ ...common, channel: 'Presencial', note: sold ? 'Compra confirmada.' : 'Separación registrada. Pendiente de confirmación.', createdAt: on(offset), nextDate: sold ? null : on(i%4) })
    const total = Math.round((Number(l.price) || 32000 + (i%15)*850)*100)
    const cash = i%7 === 0
    const initial = cash ? total : Math.round(total*0.2)
    const installments = cash ? 0 : [6,12,18][i%3]!
    const firstDue = cash ? null : on(offset+30)
    sales.push({ id, buyerId, advisorId, lotId: l.id, total: total/100, initial: initial/100, installments, months: 1, firstDue, createdAt: on(offset), soldAt: sold ? on(offset) : null })
    if (!sold) continue
    const phase = i%10
    if (phase !== 0) {
      const steps = ['Borrador']
      if (phase%2 === 0) steps.push('Borrador')
      if (phase >= 2) steps.push('Por firmar')
      if (phase >= 4) steps.push('Firmado')
      for (const [index,status] of steps.entries()) {
        const content = [
          'SIMULACIÓN LOCAL · SIN VALIDEZ LEGAL', 'Compraventa ' + ref, 'Empresa · Palma del Río', 'Comprador · ' + name,
          label, 'Importe S/ ' + (total/100).toFixed(2), 'Inicial S/ ' + (initial/100).toFixed(2),
          cash ? 'Al contado' : installments + ' cuotas mensuales desde ' + firstDue!.toISOString().slice(0,10),
          index === 0 ? 'Pendiente de revisión documental.' : 'Datos de identificación y condiciones revisados.',
          status === 'Firmado' ? 'Firma simulada para la presentación.' : '',
        ].join('\n').trim()
        const revision = { saleId: id, authorId: legal, content, status: status!, version: index+1 }
        const time = on(offset+index+1)
        revisions.push({ ...revision, createdAt: time })
        if (index+1 === steps.length) contracts.push({ ...revision, updatedAt: time })
      }
    }
    if (phase === 0) continue
    const pay = (amount: number, paidOn: Date, n: number) => payments.push({ saleId: id, companyId, authorId: accounting, amount: amount/100, paidOn, createdAt: paidOn, reference: ref + '-' + n })
    pay(initial,on(offset),0)
    for (let n=1; n<=installments; n++) {
      const due = new Date(firstDue!)
      due.setUTCMonth(due.getUTCMonth()+n,0)
      due.setUTCDate(Math.min(due.getUTCDate(),firstDue!.getUTCDate()))
      if (+due > date(0) || (i%3 === 0 && n > 1)) break
      const cents = Math.floor((total-initial)/installments) + Number(n <= (total-initial)%installments)
      pay(i%3 === 0 ? Math.round(cents/2) : cents,due,n)
    }
  }
  await db.$transaction(async tx => {
    await tx.saleBuyer.createMany({ data: buyers })
    await tx.buyerContact.createMany({ data: contacts })
    await tx.propertySale.createMany({ data: sales })
    await tx.saleContract.createMany({ data: contracts })
    await tx.contractRevision.createMany({ data: revisions })
    await tx.salePayment.createMany({ data: payments })
    const rows = await tx.propertySale.findMany({ where: { buyer: { companyId, document: { startsWith: 'DEMO-' } } }, include: {
      lot: true, buyer: { include: { contacts: true } }, payments: true, contract: { include: { revisions: true } },
    } })
    if (rows.length !== 810 || rows.some(r => r.lot.companyId !== companyId || !r.buyer.contacts.some(c => c.lotId === r.lotId && c.advisorId === r.advisorId)
      || (r.soldAt ? r.lot.inventoryStatus !== 'Vendido' : r.lot.inventoryStatus !== 'Separado' || r.contract || r.payments.length)
      || r.payments.reduce((n,p) => n+Math.round(Number(p.amount)*100),0) > Math.round(Number(r.total)*100)
      || (r.contract && !r.contract.revisions.some(v => v.version === r.contract!.version && v.content === r.contract!.content && v.status === r.contract!.status)))) throw Error('Carga inconsistente')
  }, { timeout: 60000 })
  console.log({ clientes: buyers.length, interesados: leads.length, contactos: contacts.length, operaciones: sales.length, contratos: contracts.length, versiones: revisions.length, abonos: payments.length })
}
try { await run() }
finally { await disconnectPrisma() }
