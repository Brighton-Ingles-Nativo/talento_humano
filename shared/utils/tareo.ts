import { isoDay, monday, moveDay, validDay } from './schedules'

export const frequencies = ['Semanal', 'Quincenal', 'Mensual'] as const
export function periodDates(date: string, frequency: string) {
  if (!validDay(date) || !frequencies.some(f => f === frequency)) return null
  if (frequency === 'Semanal') {
    const start = monday(date)
    return { start, end: moveDay(start, 6) }
  }
  const month = date.slice(0, 8)
  const last = new Date(month + '01')
  last.setUTCMonth(last.getUTCMonth() + 1, 0)
  if (frequency === 'Mensual') return { start: month + '01', end: isoDay(last) }
  return date.slice(-2) <= '15' ? { start: month + '01', end: month + '15' } : { start: month + '16', end: isoDay(last) }
}
export const displayDate = (date: string) => date.split('-').reverse().join('/')
export type TimesheetRow = {
  id: string, name: string, dni: string, area: string, branch: string, position: string,
  days: number, ordinary: number, extra: number, absent: number, late: number, lateMinutes: number,
  vacations?: number, permits: number, medical: number, holidays: number, rest: number, nonWorking: number,
}
export type TimesheetIssue = {
  missing?: string
  marked?: string
  contractId: string, date: string, name: string, message: string, key: string, decision: string, resolved: boolean,
}
export type Timesheet = { rows: TimesheetRow[], issues: TimesheetIssue[], fingerprint: string, unfinished: number, lastFinish?: string }

export function closingConditions(report: Timesheet, end: string, now: string) {
  const periodEnd = moveDay(end, 1) + ' 00:00'
  const earliest = report.lastFinish && report.lastFinish > periodEnd ? report.lastFinish : periodEnd
  const workers = report.rows.length
  const pending = report.issues.filter(i => !i.resolved).length
  const ended = now >= periodEnd
  const unfinished = report.unfinished
  return { workers, ended, earliest, unfinished, pending, ready: workers > 0 && ended && !unfinished && !pending }
}
