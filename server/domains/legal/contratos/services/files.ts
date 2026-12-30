import { randomUUID } from 'node:crypto'
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { getQuery, readMultipartFormData, setHeader, type H3Event } from 'h3'
import { uploadsDirectory, validFile } from '../../../../core/storage/uploads'
import { areaSession, rejectOperation } from '../../../../core/auth/area'
import { uuid } from '../../../../core/fields'
import { usePrisma } from '../../../../utils/prisma'
import { contractSale } from '../repositories/contract'

const directory = (company: string) => join(uploadsDirectory, 'company', company, 'legal', 'ventas')

export async function attach(event: H3Event) {
  const { companyId, userId: authorId } = await areaSession(event, 'Legal')
  const saleId = uuid(getQuery(event).saleId)
  if (!await contractSale(companyId, saleId)) rejectOperation('Venta no encontrada.', 404)
  const file = (await readMultipartFormData(event))?.find(f => f.name === 'file')
  if (!file?.filename || file.data.length > 10485760 || !validFile('pdf', file.data)) rejectOperation('Se requiere un PDF de hasta 10 MB.')
  const id = randomUUID()
  const path = join(directory(companyId), id + '.pdf')
  await mkdir(directory(companyId), { recursive: true })
  await writeFile(path, file.data, { flag: 'wx' })
  try {
    await usePrisma().saleFile.create({ data: { id, saleId, authorId, name: file.filename.slice(0, 200) } })
  }
  catch (e) {
    await unlink(path)
    throw e
  }
  return { id }
}

export async function download(event: H3Event) {
  const { companyId } = await areaSession(event, 'Legal')
  const id = uuid(getQuery(event).id)
  const file = await usePrisma().saleFile.findFirst({ where: { id, sale: { lot: { companyId } } } })
  if (!file) rejectOperation('Documento no disponible.', 404)
  setHeader(event, 'Content-Type', 'application/pdf')
  setHeader(event, 'Content-Disposition', 'attachment; filename="documento.pdf"')
  return readFile(join(directory(companyId), file.id + '.pdf'))
}
