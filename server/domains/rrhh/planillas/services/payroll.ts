import { createHash } from 'node:crypto'
import type { Prisma } from '../../../../generated/prisma/client'
import type { Timesheet } from '#shared/utils/tareo'
import { cents, type PayRow } from '#shared/utils/payroll'
import { isoDay, moveDay } from '#shared/utils/schedules'
import { attendanceError } from '../validations/attendance'

export const salarySelect = {
  id: true, startDate: true, endDate: true, monthlySalary: true, area: true, position: true, contractType: true,
  employee: { select: { fullName: true, dni: true } }, branch: { select: { name: true } },
  salaryChanges: {
    orderBy: [{ effective: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    select: { effective: true, amount: true, reason: true, createdAt: true, author: { select: { name: true } } },
  },
} satisfies Prisma.EmploymentContractSelect

export function salaryProfile(c: Prisma.EmploymentContractGetPayload<{ select: typeof salarySelect }>) {
  const start = isoDay(c.startDate)
  const history = c.salaryChanges.map(s => ({
    from: isoDay(s.effective), amount: s.amount.toFixed(2), reason: s.reason, author: s.author.name, recorded: s.createdAt.toISOString(),
  }))
  history.push({ from: start, amount: c.monthlySalary.toFixed(2), reason: 'Sueldo inicial del contrato', author: '', recorded: '' })
  return { id: c.id, name: c.employee.fullName, dni: c.employee.dni, area: c.area, branch: c.branch.name,
    position: c.position, type: c.contractType, start, end: c.endDate && isoDay(c.endDate), history }
}

export const payInclude = {
  payEvents: { orderBy: { version: 'desc' }, select: {
    version: true, status: true, reason: true, fingerprint: true, createdAt: true, author: { select: { name: true } },
  } },
} satisfies Prisma.TimesheetPeriodInclude

export async function payment(db: Prisma.TransactionClient, companyId: string, id: string) {
  const period = await db.timesheetPeriod.findFirst({ where: { id, companyId, status: 'CERRADO' }, include: payInclude })
  if (!period || !period.snapshot) attendanceError('Selecciona un tareo cerrado de esta empresa.', 409)
  const latest = period.payEvents[0]
  const version = latest?.version ?? 0
  const events = period.payEvents.map(e => ({ status: e.status, author: e.author.name, date: e.createdAt.toISOString(), reason: e.reason }))
  const saved = latest ? await db.payPeriodEvent.findUniqueOrThrow({ where: { periodId_version: { periodId: id, version } }, select: { snapshot: true } }) : null
  const previous = (saved?.snapshot ?? []) as unknown as PayRow[]
  if (latest?.status === 'CERRADO') {
    return { id, version, events, status: latest.status, fingerprint: latest.fingerprint, rows: previous, changed: false }
  }
  const report = period.snapshot as unknown as Timesheet
  const contracts = await db.employmentContract.findMany({
    where: { employee: { companyId }, branch: { companyId }, id: { in: report.rows.map(r => r.id) } }, select: salarySelect,
  })
  const profiles = new Map(contracts.map(c => [c.id, salaryProfile(c)]))
  const start = isoDay(period.start)
  const end = isoDay(period.end)
  const rows = report.rows.map((r) => {
    const profile = profiles.get(r.id)
    if (!profile) attendanceError('No se encontró el contrato de ' + r.name, 409)
    const first = profile.start > start ? profile.start : start
    const last = profile.end && profile.end < end ? profile.end : end
    const salaries: PayRow['salaries'] = []
    let until = last
    for (const s of profile.history) {
      if (s.from > until) continue
      const from = s.from < first ? first : s.from
      salaries.unshift({ from, until, amount: s.amount })
      if (from === first) break
      until = moveDay(from, -1)
    }
    if (first > last || !salaries.length) attendanceError('Revisa la vigencia del contrato de ' + r.name, 409)
    return { ...r, salaries }
  }).sort((a, b) => a.name.localeCompare(b.name))
  const fingerprint = createHash('sha256').update(JSON.stringify([period.version, rows])).digest('hex')
  const changed = !!latest && latest.fingerprint !== fingerprint
  const prior = new Map(previous.map(r => [r.id, r]))
  const prepared: PayRow[] = rows.map((r) => {
    const old = prior.get(r.id)
    const salary = r.salaries[0]
    const monthlyBase = period.frequency === 'Mensual' && r.salaries.length === 1 && salary?.from === start && salary.until === end
      ? cents(salary.amount) : null
    return {
      ...r, ...(monthlyBase !== null && { monthlyBase }),
      ...(old?.amounts && { amounts: old.amounts, note: old.note ?? '', confirmed: !!old.confirmed && !changed }),
    }
  })
  const reviewed = latest?.status === 'REVISADO' && prepared.every(r => r.confirmed)
  return { id, version, events, status: reviewed ? 'REVISADO' : 'ABIERTO', fingerprint, rows: prepared, changed }
}

export function payrollConflict(error: unknown): never {
  if (error && typeof error === 'object' && 'code' in error && ['P2002', 'P2034'].includes(String(error.code))) {
    attendanceError('Los datos cambiaron. Actualiza y vuelve a intentarlo.', 409)
  }
  throw error
}
