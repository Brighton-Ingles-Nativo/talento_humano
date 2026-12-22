import { hrError } from '../../../../domains/rrhh/validation'
import { laborContext } from '../../../../domains/rrhh/personal/policies/labor'
import { organizationId } from '../../../../core/companies/company'
import { respondToPublication } from '../../../../domains/rrhh/comunicaciones/services/respond-to-publication'

export default defineEventHandler(async (event) => {
  const { employeeId, companyId } = await laborContext(event)
  if (!employeeId) hrError('Trabajador no disponible.', 403)
  const id = organizationId(event)
  return respondToPublication(employeeId, companyId, id, await readBody(event))
})
