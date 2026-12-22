import { hrError } from '../../validation'
import type { H3Event } from 'h3'
import { laborContext } from '../../personal/policies/labor'

export async function wellnessContext(event: H3Event) {
  const { companyId, manager } = await laborContext(event)
  if (!manager) hrError('Se requiere acceso de RRHH.', 403)
  return companyId
}
