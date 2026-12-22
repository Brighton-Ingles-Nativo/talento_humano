import { hrError } from '../../validation'

export function date(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) hrError('Revisa la fecha.')
  const d = new Date(value)
  if (!Number.isFinite(+d) || d.toISOString().slice(0, 10) !== value) hrError('Fecha inválida.')
  return d
}
export function integer(n: unknown, min: number, max: number) {
  if (typeof n !== 'number' || !Number.isInteger(n) || n < min || n > max) hrError('El valor debe estar entre ' + min + ' y ' + max + '.')
  return n
}
