import { openingContext } from '../../../../../../domains/rrhh/seleccion/services/openings'
import { organizationId } from '../../../../../../core/companies/company'
import { getHireDetails } from '../../../../../../domains/rrhh/seleccion/services/get-hire-details'

export default defineEventHandler(async (event) => {
  const { companyId } = await openingContext(event)
  return getHireDetails(companyId, organizationId(event))
})
