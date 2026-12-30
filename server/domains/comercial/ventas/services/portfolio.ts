import { readBody, type H3Event } from 'h3'
import { areaSession, rejectOperation } from '../../../../core/auth/area'
import { date, field, uuid } from '../../../../core/fields'
import { usePrisma } from '../../../../utils/prisma'
import { inventory, portfolio } from '../repositories/portfolio'

export async function catalog(event: H3Event) {
  const ctx = await areaSession(event, 'Comercial')
  const lots = await inventory(ctx)
  return lots.map(({ sale, inventoryStatus, review, ...lot }) => ({
    operation: sale?.advisorId === ctx.userId ? { id: sale.id, buyer: sale.buyer } : null,
    ...lot, status: sale ? (sale.soldAt ? 'Vendido' : 'Separado') : review ? 'En revisión' : inventoryStatus,
  }))
}

export async function clients(event: H3Event) {
  return portfolio(await areaSession(event, 'Comercial'))
}

export async function addContact(event: H3Event) {
  const { companyId, userId: advisorId } = await areaSession(event, 'Comercial')
  const b = await readBody(event) ?? {}
  const project = field(b.project)
  const lotId = b.lotId ? uuid(b.lotId) : null
  const channel = field(b.channel, 30)
  const note = field(b.note, 2500)
  const nextDate = b.nextDate ? date(b.nextDate) : null
  const document = field(b.document, 20).toUpperCase()
  if (!/^[A-Z0-9-]{6,20}$/.test(document)) rejectOperation('Documento inválido.')
  const name = field(b.name, 180)
  const phone = field(b.phone, 25)
  await usePrisma().$transaction(async tx => {
    if (!await tx.propertyLot.findFirst({ where: { companyId, project, ...(lotId && { id: lotId }) } })) rejectOperation('Proyecto o lote incorrecto.')
    const buyer = await tx.saleBuyer.upsert({ where: { companyId_document: { companyId, document } },
      create: { companyId, document, name, phone }, update: {} })
    if (buyer.name.toUpperCase() !== name.toUpperCase() || buyer.phone !== phone) rejectOperation('Verifica los datos del cliente.', 409)
    await tx.buyerContact.create({ data: { buyerId: buyer.id, advisorId, lotId, project, note, channel, nextDate } })
  })
}
