import { openingContext } from '../../../../../../domains/rrhh/seleccion/services/openings'
import { organizationId } from '../../../../../../core/companies/company'
import { hireApplicant } from '../../../../../../domains/rrhh/seleccion/services/hire'

export default defineEventHandler(async (event) => {
  const { companyId, userId } = await openingContext(event)
  const id = organizationId(event)
  const body = await readBody(event)
  return hireApplicant(companyId, userId, id, body)
})
