import { usePrisma } from '../../../../utils/prisma'
import { payment } from './payroll'
import { isoDay } from '#shared/utils/schedules'
import type { Timesheet } from '#shared/utils/tareo'
import { summarize, type PayRow } from '#shared/utils/payroll'

export async function listPeriods(companyId: string, query: Record<string, unknown>) {
  const db = usePrisma()
  const all = await db.timesheetPeriod.findMany({
    where: { companyId }, orderBy: { start: 'desc' },
    select: {
      id: true, start: true, end: true, frequency: true, status: true, snapshot: true,
      payEvents: { take: 1, orderBy: { version: 'desc' }, select: { status: true, snapshot: true } },
      _count: { select: { documents: { where: { kind: 'BOLETA' } } } },
    },
  })
  const items = all.map(({ snapshot, payEvents, _count, ...p }) => {
    const latest = payEvents[0]
    const workers = (snapshot as unknown as Timesheet | null)?.rows?.length ?? 0
    const totals = summarize((latest?.snapshot ?? []) as unknown as PayRow[])
    const closed = latest?.status === 'CERRADO'
    return {
      ...p, start: isoDay(p.start), end: isoDay(p.end), workers, published: _count.documents,
      payStatus: closed ? 'CERRADO' : latest?.status === 'REVISADO' && totals.count === workers ? 'REVISADO' : 'ABIERTO',
      confirmed: totals.count, net: workers && totals.count === workers ? totals.net : null,
    }
  })
  const periods = items.filter(p => p.status === 'CERRADO')
  const id = query.id ? periods.find(p => p.id === query.id)?.id : query.summary ? undefined : periods[0]?.id
  const selected = id ? await payment(db, companyId, id) : null
  // Revalidate unfinished drafts against salary changes before showing their totals.
  for (const p of periods) {
    if (p.payStatus === 'CERRADO' || !p.confirmed || (id && p.id !== id)) continue
    const draft = selected ?? await payment(db, companyId, p.id)
    if (draft.changed) {
      p.confirmed = 0
      p.net = null
      p.payStatus = 'ABIERTO'
    }
  }
  return { periods, pending: items.filter(p => p.status !== 'CERRADO'), selected }
}
