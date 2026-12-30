import { date, uuid, field, amount } from '../../../../core/fields'
import type { Payment } from '../types/payment'

export function paymentInput(b: Record<string, unknown>): Payment {
  return { saleId: uuid(b.saleId), reference: field(b.reference, 100).toUpperCase(), amount: amount(b.amount), paidOn: date(b.paidOn) }
}
