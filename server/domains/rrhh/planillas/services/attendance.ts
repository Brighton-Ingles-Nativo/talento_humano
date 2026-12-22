import { findClosedPeriods } from '../repositories/closed-periods'
import { attendanceError } from '../validations/attendance'
import { usePrisma } from '../../../../utils/prisma'
import type { H3Event } from 'h3'
import type { Prisma } from '../../../../generated/prisma/client'
import { requireCompanySession } from '../../../../core/auth/session'
import { organizationId } from '../../../../core/companies/company'
import { loadPlanner } from './schedules'
import { activeOn, calendarFor, dayKinds, isoDay, validDay, moveDay, monday, monthStart, daysInMonth } from '#shared/utils/schedules'
import { blankMarks, elapsed, measure, requestKinds } from '#shared/utils/attendance'
import { limaTime } from '#shared/utils/interviews'

export async function attendanceContext(event: H3Event) {
  const user = await requireCompanySession(event)
  const companyId = organizationId(event, 'companyId')
  const company = await usePrisma().company.findFirst({ where: { id: companyId, active: true }, select: { id: true } })
  if (!company) attendanceError('Empresa no disponible.', 404)
  return { companyId, authorId: user.id }
}

export async function attendanceSpan(db: Prisma.TransactionClient, companyId: string, focus: string, span: 'week' | 'month') {
  const start = span === 'month' ? monthStart(focus) : monday(focus)
  const count = span === 'month' ? daysInMonth(start) : 7
  const last = moveDay(start, count - 1)
  const closed = await findClosedPeriods(db, companyId, new Date(start), new Date(last))
  const rows = await attendanceDay(db, companyId, start, count)
  return { start, rows: rows.map(r => ({
    ...r, locked: closed.some(p => r.date >= isoDay(p.start) && r.date <= isoDay(p.end)),
  })) }
}

export async function attendanceDay(db: Prisma.TransactionClient, companyId: string, date: string, week: boolean | number = false, contractId?: string) {
  if (!validDay(date)) attendanceError('Fecha inválida.')
  const day = new Date(date)
  const count = typeof week === 'number' ? week : week ? 7 : 1
  const last = new Date(moveDay(date, count - 1))
  const scope = { id: contractId, employee: { companyId }, branch: { companyId } }
  const [planner, contracts, requests] = await Promise.all([
    loadPlanner(db, companyId, contractId),
    db.employmentContract.findMany({
      where: { ...scope, startDate: { lte: last }, OR: [{ endDate: null }, { endDate: { gte: day } }] },
      select: { id: true, employee: { select: { dni: true } }, punches: {
        where: { date: { gte: day, lte: last } }, orderBy: { version: 'desc' }, include: { author: { select: { name: true } } },
      } },
    }),
    db.attendanceRequest.findMany({
      where: { contract: scope, start: { lte: last }, end: { gte: day } },
      include: { author: { select: { name: true } }, reviewer: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    }),
  ])
  const lookup = new Map(contracts.map(c => [c.id, c]))
  const timestamp = limaTime(new Date())
  const dates = Array.from({ length: count }, (_, i) => moveDay(date, i))
  return planner.workers.filter(w => lookup.has(w.id)).flatMap((w) => {
    const c = lookup.get(w.id)!
    const at = calendarFor(planner, w)
    const personal = requests.filter(r => r.contractId === w.id)
    return dates.filter(d => activeOn(w, d)).map((date) => {
      const now = elapsed(date, timestamp)
      const plan = at(date)!
      const history = c.punches.filter(p => isoDay(p.date) === date)
      const current = history[0]
      const version = current?.version ?? 0
      const metrics = measure(current ?? blankMarks(), plan.shift, now)
      const records = personal.filter(r => isoDay(r.start) <= date && isoDay(r.end) >= date).map(r => ({
        id: r.id, kind: r.kind as keyof typeof requestKinds, start: isoDay(r.start), end: isoDay(r.end),
        author: r.author.name, reviewer: r.reviewer?.name, status: r.status, reason: r.reason,
        minutes: r.minutes, document: !!r.path,
        outdated: (r.kind === 'EXTRA' || r.kind === 'JUSTIFICACION') && (r.version !== version || (r.kind === 'EXTRA' && r.minutes !== metrics.extra)),
      }))
      const approved = records.filter(r => !r.outdated && r.status === 'APROBADA')
      const leave = approved.find(r => ['PERMISO', 'MEDICO', 'VACACIONES'].includes(r.kind))
      const justified = approved.some(r => r.kind === 'JUSTIFICACION')
      const issues: string[] = []
      if (metrics.absent && !leave) issues.push('Falta')
      if (metrics.incomplete) issues.push('Marcación incompleta')
      if (metrics.late) issues.push('Tardanza de ' + metrics.late + ' min')
      if (metrics.early) issues.push('Salida anticipada de ' + metrics.early + ' min')
      if (metrics.has && !plan.shift) issues.push('Trabajo sin turno')
      if (metrics.has && leave) issues.push('Marcación durante permiso')
      const label = plan.shift ? plan.shift.name + ' · ' + plan.shift.start + '–' + plan.shift.end
        : plan.missing ? 'Sin horario' : plan.dayOff && !plan.exception ? dayKinds[plan.dayOff.kind] : 'Descanso'
      const status = leave ? requestKinds[leave.kind] : justified ? 'Justificada' : issues[0]
        ?? (metrics.complete ? 'Puntual' : metrics.has ? 'En curso' : plan.shift ? 'Pendiente' : label)
      return {
        id: w.id, name: w.name, dni: c.employee.dni, branch: w.branch, area: w.area, position: w.position,
        label, status, metrics, issues, justified, records, version, history, date, shift: plan.shift,
        dayKind: plan.dayOff?.kind, missing: plan.missing,
        finished: !plan.shift || now >= elapsed(date, (plan.shift.end < plan.shift.start ? moveDay(date, 1) : date) + ' ' + plan.shift.end),
        started: !!plan.shift && now >= elapsed(date, date + ' ' + plan.shift.start),
      }
    })
  })
}

export function getDailyAttendance(companyId: string, date: string) {
  return attendanceDay(usePrisma(), companyId, date)
}
