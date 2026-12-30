import { rejectOperation } from './auth/area'

export function field(value: unknown, max = 120) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) rejectOperation('Revisa los campos obligatorios y su longitud.')
  return value.trim()
}
export function uuid(value: unknown) {
  if (typeof value !== 'string' || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value)) rejectOperation('Identificador inválido.')
  return value
}
export function amount(value: unknown, allowZero = false) {
  if (typeof value !== 'number' && typeof value !== 'string') rejectOperation('Importe inválido.')
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(String(value)) || !Number.isFinite(Number(value)) || (!allowZero && !Number(value))) rejectOperation('Revisa los importes y decimales.')
  return Number(value)
}

export const cents = (n: unknown) => Math.round(Number(n) * 100)
export function date(value: unknown) {
  const raw = field(value, 10)
  const day = new Date(raw)
  if (!Number.isFinite(+day) || day.toISOString().slice(0, 10) !== raw) rejectOperation('Fecha inválida.')
  return day
}
