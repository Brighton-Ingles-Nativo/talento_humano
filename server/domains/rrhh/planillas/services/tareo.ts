import { createHash } from 'node:crypto'
import type { Prisma } from '../../../../generated/prisma/client'
import { attendanceDay } from './attendance'
import { isoDay, moveDay } from '#shared/utils/schedules'
import { clockNames, prettyMinutes, requestKinds } from '#shared/utils/attendance'
import type { Timesheet, TimesheetRow, TimesheetIssue } from '#shared/utils/tareo'

const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex')

export async function calculateTareo(db: Prisma.TransactionClient, companyId: string, period: {
  start: Date, end: Date, events: { reviewKey: string | null }[],
}): Promise<Timesheet> {
  const count = (period.end.getTime() - period.start.getTime()) / 86400000 + 1
  const days = await attendanceDay(db, companyId, isoDay(period.start), count)
  const reviewed = new Set(period.events.map(e => e.reviewKey))
  const totals = new Map<string, TimesheetRow>()
  const issues: TimesheetIssue[] = []
  const evidence: string[] = []
  let unfinished = 0
  let lastFinish = ''
  for (const day of days) {
    const { id, name, dni, area, branch, position, metrics, date, shift } = day
    const row = totals.get(id) ?? {
      id, name, dni, area, branch, position, days: 0, ordinary: 0, extra: 0, absent: 0,
      late: 0, lateMinutes: 0, permits: 0, medical: 0, holidays: 0, rest: 0, nonWorking: 0,
    }
    totals.set(id, row)
    const records = day.records.filter(r => !r.outdated)
    const source = digest([id, date, day.version, day.label, day.dayKind, shift, records.map(r => [r.id, r.status]).sort()])
    evidence.push(source)
    function issue(message: string, decision = '', detail?: Pick<TimesheetIssue, 'missing' | 'marked'>) {
      const key = digest([source, message])
      issues.push({ contractId: id, date, name, message, key, decision, resolved: !!decision && reviewed.has(key), ...detail })
    }
    if (day.dayKind === 'FERIADO') row.holidays++
    if (day.dayKind === 'NO_LABORABLE') row.nonWorking++
    if (day.label === 'Descanso') row.rest++
    if (day.status === 'Permiso') row.permits++
    if (day.status === 'Descanso médico') row.medical++
    if (day.status === 'Vacaciones') row.vacations = (row.vacations ?? 0) + 1
    const leave = ['Permiso', 'Descanso médico', 'Vacaciones'].includes(day.status)
    if (metrics.complete && !leave && shift) {
      row.days++
      row.ordinary += metrics.worked - metrics.extra
      if (records.some(r => r.kind === 'EXTRA' && r.status === 'APROBADA')) row.extra += metrics.extra
      if (metrics.extra && !records.some(r => r.kind === 'EXTRA')) {
        issue('Tiempo adicional sin solicitud · ' + prettyMinutes(metrics.extra), 'Excluir tiempo adicional')
      }
    }
    if (!day.justified && !leave && metrics.late) {
      row.late++
      row.lateMinutes += metrics.late
    }
    for (const r of records) {
      if (r.status === 'PENDIENTE') issue(requestKinds[r.kind] + ' pendiente de aprobación')
    }
    if (day.missing && !leave) issue('Sin horario asignado')
    if (!day.finished && !leave && shift) {
      unfinished++
      const finish = (shift.end < shift.start ? moveDay(date, 1) : date) + ' ' + shift.end
      if (finish > lastFinish) lastFinish = finish
    }
    if (metrics.incomplete) {
      const m = day.history[0]!
      issue('Marcación incompleta', '', {
        missing: clockNames(m),
        marked: [m.arrival && 'Entrada ' + m.arrival, m.breakStart && 'Inicio de refrigerio ' + m.breakStart,
          m.breakEnd && 'Fin de refrigerio ' + m.breakEnd, m.departure && 'Salida ' + m.departure].filter(Boolean).join(' · '),
      })
    }
    if (metrics.has && !shift) issue('Trabajo sin turno programado')
    if (metrics.has && leave) issue('Marcaciones durante un permiso o descanso médico')
    if (!day.justified && !leave) {
      if (metrics.absent) {
        row.absent++
        issue('Falta sin justificar', 'Confirmar falta')
      }
      if (metrics.early && metrics.complete) issue('Salida anticipada · ' + prettyMinutes(metrics.early), 'Confirmar salida anticipada')
    }
  }
  const rows = [...totals.values()].sort((a, b) => a.id.localeCompare(b.id))
  return { rows, issues, unfinished, lastFinish, fingerprint: digest([rows, unfinished, evidence.sort(), issues.map(i => [i.key, i.resolved]).sort()]) }
}

export const eventSelect = {
  action: true, reason: true, createdAt: true, reviewKey: true, author: { select: { name: true } },
} as const
