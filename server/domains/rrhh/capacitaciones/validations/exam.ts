import { hrError } from '../../validation'

export function examNumber(value: unknown, max: number, min = 1) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) hrError('Revisa los valores numéricos del examen.')
  return value
}
