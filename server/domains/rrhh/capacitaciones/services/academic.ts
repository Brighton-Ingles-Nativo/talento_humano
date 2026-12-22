import { hrError } from '../../validation'

export function examConflict(error: unknown): never {
  if (error && typeof error === 'object' && 'code' in error) {
    if (error.code === 'P2002') hrError('Registro duplicado. Revisa el título o actualiza los intentos.', 409)
    if (['P2003', 'P2034', 'P2025'].includes(String(error.code))) hrError('El registro está en uso o cambió. Actualiza la página.', 409)
  }
  throw error
}
