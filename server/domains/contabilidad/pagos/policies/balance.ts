import { cents } from '../../../../core/fields'
import { limaDay, rejectOperation } from '../../../../core/auth/area'
import type { Payment } from '../types/payment'

export function checkPayment(p: Payment, total: unknown, paid: number) {
  if (p.paidOn > limaDay()) rejectOperation('La fecha del pago no puede ser futura.')
  if (paid + cents(p.amount) > cents(total)) rejectOperation('El importe supera el saldo disponible.', 409)
}
