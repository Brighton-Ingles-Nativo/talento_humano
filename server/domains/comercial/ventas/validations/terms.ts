import { amount, date } from '../../../../core/fields'
import { checkTerms } from '../policies/terms'

export function saleTerms(b: Record<string, unknown>) {
  const installments = Number(b.installments)
  const terms = {
    total: amount(b.total), initial: amount(b.initial, true), installments,
    months: installments ? Number(b.months) : 1, firstDue: installments ? date(b.firstDue) : null,
  }
  checkTerms(terms)
  return terms
}
