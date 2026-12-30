import { readBody, type H3Event } from 'h3'
import { usePrisma } from '../../../../utils/prisma'
import { areaSession, rejectOperation } from '../../../../core/auth/area'
import { saleTerms } from '../validations/terms'
import { field, uuid } from '../../../../core/fields'
import { sellable } from '../repositories/sales'

export async function manageSale(event: H3Event) {
  const { companyId, userId: advisorId } = await areaSession(event, 'Comercial')
  const db = usePrisma()
  const b = await readBody(event) ?? {}
  if (b.action === 'confirm' || b.action === 'release') {
    const where = { id: uuid(b.id), lot: { companyId }, advisorId, soldAt: null }
    await db.$transaction(async tx => {
      const sale = await tx.propertySale.findFirst({ where })
      if (!sale) rejectOperation('La separación ya no está disponible.', 409)
      const confirm = b.action === 'confirm'
      const result = confirm ? await tx.propertySale.updateMany({ where, data: { soldAt: new Date() } })
        : await tx.propertySale.deleteMany({ where })
      if (!result.count) rejectOperation('La separación ya no está disponible.', 409)
      await tx.propertyLot.updateMany({ where: { companyId, id: sale.lotId, inventoryStatus: 'Separado' },
        data: { inventoryStatus: 'Disponible' } })
      const lot = await tx.propertyLot.findUniqueOrThrow({ where: { id: sale.lotId } })
      await tx.buyerContact.create({ data: { advisorId, buyerId: sale.buyerId, lotId: lot.id, project: lot.project,
        channel: 'Comercial', note: confirm ? 'Compra confirmada.' : 'Separación liberada.' } })
    })
    return
  }
  if (!['reserve', 'sell'].includes(b.action)) rejectOperation('Operación desconocida.')
  const document = field(b.document, 20).toUpperCase()
  if (!/^[A-Z0-9-]{6,20}$/.test(document)) rejectOperation('Documento inválido.')
  const name = field(b.name, 180)
  const phone = field(b.phone, 25)
  const terms = saleTerms(b)
  await db.$transaction(async tx => {
    const lotId = uuid(b.lotId)
    const lot = await tx.propertyLot.findFirst({ where: { id: lotId, ...sellable(companyId) } })
    if (!lot) rejectOperation('Lote no disponible.', 409)
    const buyer = await tx.saleBuyer.upsert({ where: { companyId_document: { companyId, document } },
      create: { companyId, document, name, phone }, update: {} })
    if (buyer.name.toUpperCase() !== name.toUpperCase() || buyer.phone !== phone) rejectOperation('El documento ya tiene otros datos registrados. Verifica el nombre y teléfono.', 409)
    await tx.propertySale.create({ data: { advisorId, lotId, buyerId: buyer.id, ...terms, soldAt: b.action === 'sell' ? new Date() : null } })
    await tx.buyerContact.create({ data: { advisorId, lotId, buyerId: buyer.id, project: lot.project,
      channel: 'Comercial', note: b.action === 'sell' ? 'Compra confirmada.' : 'Separación registrada.' } })
  })
}
