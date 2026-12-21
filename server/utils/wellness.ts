import type { H3Event } from 'h3'
import { laborContext } from './labor'
import { courseError } from './courses'

export async function wellnessContext(event: H3Event) {
  const { companyId, manager } = await laborContext(event)
  if (!manager) courseError('Se requiere acceso de RRHH.', 403)
  return companyId
}
