import { openingContext } from '../../../../../../domains/rrhh/seleccion/services/openings'
import { organizationId } from '../../../../../../core/companies/company'
import { reviewApplication } from '../../../../../../domains/rrhh/seleccion/services/review-application'

export default defineEventHandler(async (event) => {
  const { companyId, userId } = await openingContext(event)
  const id = organizationId(event)
  return reviewApplication(companyId, userId, id, await readBody(event))
})
