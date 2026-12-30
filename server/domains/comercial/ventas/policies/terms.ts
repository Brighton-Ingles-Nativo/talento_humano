import type { Terms } from '../types/sale'
import { rejectOperation } from '../../../../core/auth/area'

import { cents } from '../../../../core/fields'

export function checkTerms(t: Terms) {
  const credit = cents(t.total) - cents(t.initial)
  if (credit < 0 || !Number.isInteger(t.installments) || t.installments < 0 || t.installments > Math.min(360, credit)
    || ![1, 2, 3, 6, 12].includes(t.months) || (credit > 0 && (!t.installments || !t.firstDue))) {
    rejectOperation('Verifica la inicial, las cuotas y el primer vencimiento.')
  }
}

// Se aplica cada abono a la inicial y luego a las cuotas por vencimiento.
export function schedule(t: Terms, paid: number, soldAt: Date) {
  const credit = cents(t.total) - cents(t.initial)
  const result = []
  for (let i = 0; i <= t.installments; i++) {
    const due = new Date(i && t.firstDue ? t.firstDue : soldAt)
    if (i && t.firstDue) {
      due.setUTCMonth(due.getUTCMonth() + (i - 1) * t.months + 1, 0)
      due.setUTCDate(Math.min(due.getUTCDate(), t.firstDue.getUTCDate()))
    }
    const value = i ? Math.floor(credit / t.installments) + Number(i <= credit % t.installments) : cents(t.initial)
    if (value) result.push({ number: i, due: due.toISOString().slice(0, 10), amount: value / 100, balance: Math.max(0, value - paid) / 100 })
    paid = Math.max(0, paid - value)
  }
  return result
}
