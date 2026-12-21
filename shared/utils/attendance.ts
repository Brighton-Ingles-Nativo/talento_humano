import type { Shift } from './schedules'

export const clocks = ['arrival', 'breakStart', 'breakEnd', 'departure'] as const
export const clockLabels = ['Entrada', 'Inicio refrigerio', 'Fin refrigerio', 'Salida']
export type Marks = Record<typeof clocks[number], string>
export function missingClocks(m: Marks) {
  return clocks.filter(k => !m[k] && (k === 'arrival' || k === 'departure' || !!m.breakStart || !!m.breakEnd))
}
export function clockNames(m: Marks) {
  return missingClocks(m).map(k => clockLabels[clocks.indexOf(k)]!.toLowerCase()).join(' y ')
}
export type ImportRow = Marks & { dni: string, date: string, line: number }
export const blankMarks = (): Marks => ({ arrival: '', breakStart: '', breakEnd: '', departure: '' })
export const requestKinds = { PERMISO: 'Permiso', MEDICO: 'Descanso médico', EXTRA: 'Horas extras', JUSTIFICACION: 'Justificación', VACACIONES: 'Vacaciones' }
const minutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3))
export const prettyMinutes = (n: number) => Math.floor(n / 60) + ' h ' + n % 60 + ' min'
export function elapsed(date: string, now: string) {
  return (Date.parse(now.slice(0, 10)) - Date.parse(date)) / 60000 + minutes(now.slice(11))
}

export function measure(m: Marks, shift: Shift | undefined, now: number) {
  const start = shift ? minutes(shift.start) : 0
  const overnight = !!shift && shift.end < shift.start
  const end = shift ? minutes(shift.end) + (overnight ? 1440 : 0) : 1440
  let previous = -1
  let error = ''
  const times = clocks.map((key) => {
    const s = m[key]
    if (!s) return -1
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) error = 'Hora inválida'
    let time = minutes(s)
    if (overnight && time < start && (time < (start + end - 1440) / 2 || time < previous)) time += 1440
    if (time <= previous) error = 'Horas fuera de orden'
    if (time > now) error = 'Marcación futura'
    previous = time
    return time
  })
  const [a, b, c, d] = times as [number, number, number, number]
  if (d >= 0 && a >= 0 && d - a >= 1440) error = 'La jornada debe durar menos de 24 horas'
  const has = times.some(t => t >= 0)
  const complete = a >= 0 && d >= 0 && (b >= 0) === (c >= 0)
  const pause = b >= 0 && c >= 0 ? c - b : shift?.breakMinutes ?? 0
  const worked = complete ? Math.max(0, d - a - pause) : 0
  const late = shift && a >= 0 ? Math.max(0, a - start) : 0
  const extra = shift && complete ? Math.max(0, worked - (end - start - shift.breakMinutes)) : 0
  const incomplete = has && !complete && (now >= end || a < 0 || d >= 0 || (c >= 0 && b < 0))
  const absent = !!shift && !has && now >= end
  const early = shift && d >= 0 ? Math.max(0, end - d) : 0
  return { error, has, complete, worked, late, extra, incomplete, absent, early }
}
