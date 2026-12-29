import { usePrisma } from '../../../../utils/prisma'
import { isoDay } from '#shared/utils/schedules'
import { breakdown, type PayRow } from '#shared/utils/payroll'
import type { LaborContext } from '../../personal/types/context'
import { hrError } from '../../validation'
import { lastPayment } from '../policies/payslips'

export async function listPayslips({ companyId, manager }: LaborContext, requested: unknown) {
  if (!manager) hrError('Se requiere acceso de RRHH.', 403)
  const db = usePrisma()
  const all = await db.timesheetPeriod.findMany({
    where: { companyId, OR: [{ status: 'CERRADO' }, { documents: { some: { kind: 'BOLETA' } } }] },
    orderBy: { start: 'desc' },
    select: {
      id: true, start: true, end: true, frequency: true, status: true, payEvents: lastPayment,
      _count: { select: { documents: { where: { kind: 'BOLETA' } } } },
    },
  })
  const rosters = new Map<string, Map<string, PayRow>>()
  const periods = all.map((p) => {
    const latest = p.payEvents[0]
    const roster = new Map<string, PayRow>()
    if (p.status === 'CERRADO' && latest?.status === 'CERRADO' && Array.isArray(latest.snapshot)) {
      for (const row of latest.snapshot as unknown as PayRow[]) {
        if (row.confirmed && row.amounts) roster.set(row.id, row)
      }
    }
    rosters.set(p.id, roster)
    return {
      id: p.id, start: isoDay(p.start), end: isoDay(p.end), frequency: p.frequency,
      closed: roster.size > 0, published: p._count.documents,
    }
  }).filter(p => p.closed || p.published)
  const selected = requested ? periods.find(p => p.id === requested) : periods.find(p => p.closed) ?? periods[0]
  const roster = selected ? rosters.get(selected.id)! : new Map<string, PayRow>()
  const contracts = selected ? await db.employmentContract.findMany({
    where: {
      branch: { companyId }, employee: { companyId },
      OR: [{ id: { in: [...roster.keys()] } }, { documents: { some: { periodId: selected.id, kind: 'BOLETA' } } }],
    },
    orderBy: { employee: { fullName: 'asc' } },
    select: {
      id: true, employee: { select: { fullName: true, dni: true } }, area: true, position: true, branch: { select: { name: true } },
      documents: {
        where: { kind: 'BOLETA', period: { companyId } }, orderBy: { createdAt: 'desc' },
        select: { id: true, title: true, createdAt: true, receivedAt: true, periodId: true, period: { select: { start: true, end: true } } },
      },
    },
  }) : []
  const rows = contracts.map(c => {
    const r = roster.get(c.id)
    return {
      id: c.id, name: r?.name ?? c.employee.fullName, dni: r?.dni ?? c.employee.dni,
      area: r?.area ?? c.area, branch: r?.branch ?? c.branch.name, position: r?.position ?? c.position,
      totals: r?.amounts ? breakdown(r.amounts) : null,
      document: c.documents.find(d => d.periodId === selected?.id),
      history: c.documents.filter(d => d.periodId !== selected?.id),
    }
  })
  return { periods, selected, rows }
}
