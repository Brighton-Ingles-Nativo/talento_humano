export const interviewModes = { PRESENCIAL: 'Presencial', VIRTUAL: 'Virtual', TELEFONICA: 'Telefónica' } as const
export const interviewResults = { FAVORABLE: 'Favorable', NO_FAVORABLE: 'No favorable', NO_ASISTIO: 'No asistió' } as const
export const interviewStates = { PROGRAMADA: 'Programada', REALIZADA: 'Realizada', CANCELADA: 'Cancelada' } as const
export type InterviewMode = keyof typeof interviewModes
export type InterviewResult = keyof typeof interviewResults
export type Interview = {
  id: string
  applicationId: string
  scheduledAt: string
  interviewer: { id: string, name: string }
  mode: InterviewMode
  location: string
  notes: string
  status: keyof typeof interviewStates
  result: InterviewResult | null
  feedback: string | null
  version: number
}

export function canScheduleInterview(status: string) {
  return ['RECIBIDA', 'PRESELECCION', 'ENTREVISTA', 'EVALUACION'].includes(status)
}

const localTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
export function limaTime(value: Date | string) {
  return localTime.format(new Date(value))
}

export function interviewLabel(value: Date | string) {
  const local = limaTime(value)
  return local.slice(0, 10).split('-').reverse().join('/') + ' · ' + local.slice(11)
}

export function parseInterview(input: Record<string, unknown>) {
  const text = (key: string) => typeof input[key] === 'string' ? input[key].trim() : ''
  const interviewerId = text('interviewerId')
  const mode = text('mode') as InterviewMode
  const location = text('location')
  const notes = text('notes')
  const date = text('date')
  const time = text('time')
  if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(interviewerId)
    || !Object.hasOwn(interviewModes, mode) || !location || location.length > 500 || notes.length > 1000
    || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null
  if (mode === 'VIRTUAL' && (!URL.canParse(location) || new URL(location).protocol !== 'https:')) return null
  if (mode === 'TELEFONICA' && (!/^\+?[\d ()-]+$/.test(location) || !/^\d{7,15}$/.test(location.replace(/\D/g, '')))) return null
  const scheduledAt = new Date(date + 'T' + time + ':00-05:00')
  if (!Number.isFinite(scheduledAt.getTime()) || limaTime(scheduledAt) !== date + ' ' + time) return null
  return { interviewerId, scheduledAt, mode, location, notes }
}
