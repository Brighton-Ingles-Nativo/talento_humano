import { hrError } from '../../validation'
import { limaTime } from '#shared/utils/interviews'

export function laborMonth(value: unknown) {
  const month = String(value ?? limaTime(new Date()).slice(0, 7))
  if (!/^\d{4}-(0[1-9]|1[012])$/.test(month)) hrError('Mes inválido.')
  const first = new Date(month + '-01')
  const until = new Date(first)
  until.setUTCMonth(until.getUTCMonth() + 1)
  return { month, first, until }
}
