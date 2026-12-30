import { availableLots, sales } from '../repositories/sales'
import { schedule } from '../policies/terms'
import { cents } from '../../../../core/fields'
import type { Scope } from '../types/sale'

export async function listSales(ctx: Scope, view: 'advisor' | 'legal' | 'accounts') {
  const own = view === 'advisor'
  const rows = await sales(ctx.companyId, own ? ctx.userId : undefined, view === 'legal')
  return {
    company: ctx.company,
    lots: own ? await availableLots(ctx.companyId) : [],
    sales: rows.map(s => {
      const paid = s.payments.reduce((sum, p) => sum + cents(p.amount), 0)
      const terms = { ...s, total: Number(s.total), initial: Number(s.initial) }
      return { ...terms, paid: paid / 100, balance: (cents(s.total) - paid) / 100,
        payments: view === 'accounts' ? s.payments : [],
        schedule: s.soldAt ? schedule(terms, paid, new Date(+s.soldAt - 5 * 3600000)) : [],
      }
    }),
  }
}
