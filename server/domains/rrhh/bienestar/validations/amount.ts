import { hrError } from '../../validation'

export function cents(value: string) {
  if (!/^\d{1,7}([.,]\d{1,2})?$/.test(value)) hrError('Usa un monto de hasta siete cifras y dos decimales.')
  return Math.round(Number(value.replace(',', '.')) * 100)
}
