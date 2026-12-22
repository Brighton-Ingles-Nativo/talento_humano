import { openingContext } from '../../../../../../domains/rrhh/seleccion/services/openings'
import { organizationId } from '../../../../../../core/companies/company'
import { manageInterview } from '../../../../../../domains/rrhh/seleccion/services/manage-interview'

export default defineEventHandler(async (event) => {
  const { companyId, userId } = await openingContext(event)
  const applicationId = organizationId(event)
  return manageInterview(companyId, userId, applicationId, await readBody(event))
})
