import { readBody, type H3Event } from 'h3'
import { areaSession, rejectOperation } from '../../../../core/auth/area'
import { usePrisma } from '../../../../utils/prisma'
import { contractInput } from '../validations/contract'
import { checkStatus } from '../policies/status'
import { contractSale } from '../repositories/contract'

export async function saveContract(event: H3Event) {
  const { companyId, userId: authorId } = await areaSession(event, 'Legal')
  const { saleId, content, status, version } = contractInput(await readBody(event) ?? {})
  const sale = await contractSale(companyId, saleId)
  if (!sale) rejectOperation('Venta no disponible.', 404)
  const current = sale.contract
  if ((current?.version ?? 0) !== version) rejectOperation('Contrato actualizado. Recarga la venta.', 409)
  checkStatus(current?.status, status)
  if (current?.status === 'Por firmar' && current.content !== content) rejectOperation('Vuelve a borrador antes de modificar el documento.')
  const db = usePrisma()
  await db.$transaction(async tx => {
    if (!current) await tx.saleContract.create({ data: { saleId, content, status, authorId } })
    else {
      const result = await tx.saleContract.updateMany({ where: { saleId, version }, data: { content, status, authorId, version: { increment: 1 } } })
      if (!result.count) rejectOperation('Contrato actualizado. Recarga la venta.', 409)
    }
    await tx.contractRevision.create({ data: { saleId, version: version + 1, content, status, authorId } })
  })
}
