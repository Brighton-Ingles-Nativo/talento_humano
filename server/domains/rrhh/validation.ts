export function hrError(message: string, statusCode = 400): never {
  throw createError({ message, statusCode })
}

export function hrText(value: unknown, max: number, optional = false) {
  const s = typeof value === 'string' ? value.trim() : ''
  if ((!optional && !s) || s.length > max) hrError('Revisa los campos obligatorios y su longitud.')
  return s
}

export function validId(value: unknown) {
  if (typeof value !== 'string' || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value)) hrError('Selección inválida.')
  return value
}
