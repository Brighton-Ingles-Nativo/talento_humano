import { courseError } from './courses'
export const examItems = { orderBy: { position: 'asc' }, include: { question: true } } as const

export function examNumber(value: unknown, max: number, min = 1) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) courseError('Revisa los valores numéricos del examen.')
  return value
}
export function examId(value: unknown) {
  if (typeof value !== 'string' || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value)) courseError('Selección inválida.')
  return value
}
export function examConflict(error: unknown): never {
  if (error && typeof error === 'object' && 'code' in error) {
    if (error.code === 'P2002') courseError('Registro duplicado. Revisa el título o actualiza los intentos.', 409)
    if (['P2003', 'P2034', 'P2025'].includes(String(error.code))) courseError('El registro está en uso o cambió. Actualiza la página.', 409)
  }
  throw error
}
