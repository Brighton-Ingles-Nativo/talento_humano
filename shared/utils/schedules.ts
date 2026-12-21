export const weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
export const months = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
export const monthStart = (date: string) => date.slice(0, 7) + '-01'
export const daysInMonth = (date: string) => new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)), 0)).getUTCDate()
export function moveMonth(date: string, offset: number) {
  const last = new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) + offset, 0))
  const day = Math.min(Number(date.slice(8, 10)), last.getUTCDate())
  return isoDay(new Date(Date.UTC(last.getUTCFullYear(), last.getUTCMonth(), day)))
}
export const monthLabel = (date: string) => months[Number(date.slice(5, 7)) - 1] + ' ' + date.slice(0, 4)
export const isoDay = (date: Date) => date.toISOString().slice(0, 10)
export const moveDay = (date: string, offset: number) => isoDay(new Date(Date.parse(date) + offset * 86400000))
export const monday = (date: string) => moveDay(date, -((new Date(date).getUTCDay() + 6) % 7))
export const validDay = (date: unknown): date is string => typeof date === 'string'
  && /^[1-9]\d{3}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) && isoDay(new Date(date)) === date
export type Shift = { id: string, name: string, start: string, end: string, breakMinutes: number }
export type Schedule = { id: string, name: string, days: string[] }
type Rule = { since: string, scheduleId: string | null }
export type DefaultRule = Rule & { area: string, branchId: string }
export type Worker = {
  id: string, name: string, branchId: string, branch: string, area: string, position: string,
  start: string, end: string | null, assignments: Rule[], exceptions: { date: string, shiftId: string | null }[],
}
export const dayKinds = { FERIADO: 'Feriado', NO_LABORABLE: 'Día no laborable' }
export type DayOff = { id: string, date: string, name: string, kind: keyof typeof dayKinds }
export type Planner = {
  areas: Pick<Worker, 'id' | 'branchId' | 'branch' | 'area'>[]
  shifts: Shift[], schedules: Schedule[], workers: Worker[], defaults: DefaultRule[], daysOff: DayOff[]
}

export function duration(start: string, end: string) {
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
  return (minutes(end) - minutes(start) + 1440) % 1440
}
export const overlaps = (before?: Shift, after?: Shift) => !!before && !!after && before.start > before.end && before.end > after.start
export const activeOn = (worker: Worker, date: string) => worker.start <= date && (!worker.end || date <= worker.end)
export const sameGroup = (w: Pick<Worker, 'branchId' | 'area'>, rule: Pick<DefaultRule, 'area' | 'branchId'>) => w.branchId === rule.branchId && w.area === rule.area

export function calendarFor(data: Planner, worker: Worker) {
  const defaults = data.defaults.filter(rule => sameGroup(worker, rule))
  const exceptions = new Map(worker.exceptions.map(e => [e.date, e]))
  const daysOff = new Map(data.daysOff.map(d => [d.date, d]))
  return (date: string) => {
    if (!activeOn(worker, date)) return null
    // Both rule lists come from the API ordered by descending effective date.
    const own = worker.assignments.find(r => r.since <= date)
    const rule = own?.scheduleId ? own : defaults.find(r => r.since <= date)
    const schedule = data.schedules.find(s => s.id === rule?.scheduleId)
    const exception = exceptions.get(date)
    const dayOff = daysOff.get(date)
    let shiftId = exception?.shiftId
    if (!exception && !dayOff && schedule && rule) {
      const index = (Date.parse(date) - Date.parse(monday(rule.since))) / 86400000
      shiftId = schedule.days[index % schedule.days.length]
    }
    const shift = data.shifts.find(s => s.id === shiftId)
    const exceeds = !!shift && worker.end === date && shift.start > shift.end && shift.end !== '00:00'
    return {
      shift: exceeds ? undefined : shift, schedule, exception: !!exception, inherited: !!schedule && !own?.scheduleId,
      missing: exceeds || (!exception && !schedule && !dayOff), exceeds, dayOff,
    }
  }
}
