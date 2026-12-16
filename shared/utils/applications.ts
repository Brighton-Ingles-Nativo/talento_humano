export const reviewStages = {
  RECIBIDA: 'Recibida',
  PRESELECCION: 'Preselección',
  ENTREVISTA: 'Entrevista',
  EVALUACION: 'Evaluación',
  SELECCIONADA: 'Seleccionada',
  DESCARTADA: 'No seleccionada',
} as const

export const applicationStages = { ...reviewStages, CONTRATADA: 'Contratada' } as const
export type ApplicationStage = keyof typeof applicationStages
export const resumeLimit = 5 * 1024 * 1024

export function parseApplicant(input: Record<string, string>) {
  const fullName = input.fullName?.trim().replace(/\s+/g, ' ')
  const email = input.email?.trim().toLowerCase()
  const phone = input.phone?.trim()
  if (!fullName || fullName.length < 2 || fullName.length > 180
    || !email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    || !phone || phone.length > 25 || !/^\+?[\d ()-]+$/.test(phone)
    || !/^\d{7,15}$/.test(phone.replace(/\D/g, ''))) return null
  return { fullName, email, phone }
}

export function parseReview(input: { status?: unknown, note?: unknown }) {
  const note = typeof input.note === 'string' ? input.note.trim() : ''
  if (typeof input.status !== 'string' || !Object.hasOwn(reviewStages, input.status) || note.length > 1500) return null
  return { status: input.status as ApplicationStage, note }
}
