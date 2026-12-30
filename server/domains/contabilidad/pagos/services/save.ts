import { readBody, type H3Event } from 'h3'
import { areaSession, rejectOperation } from '../../../../core/auth/area'
import { usePrisma } from '../../../../utils/prisma'
import { cents } from '../../../../core/fields'
import { paymentInput } from '../validations/payment'
import { payableSale } from '../repositories/payment'
import { checkPayment } from '../policies/balance'

export async function savePayment(event: H3Event) {
  const { companyId, userId: authorId } = await areaSession(event, 'Contabilidad')
  const payment = paymentInput(await readBody(event) ?? {})
  await usePrisma().$transaction(async tx => {
    const sale = await payableSale(tx, companyId, payment.saleId)
    if (!sale) rejectOperation('Venta no disponible.', 404)
    checkPayment(payment, sale.total, sale.payments.reduce((sum, p) => sum + cents(p.amount), 0))
    await tx.salePayment.create({ data: { ...payment, companyId, authorId } })
  }, { isolationLevel: 'Serializable' })
}
