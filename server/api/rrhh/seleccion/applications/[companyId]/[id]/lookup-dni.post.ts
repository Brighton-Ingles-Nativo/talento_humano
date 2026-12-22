import { organizationId } from '../../../../../../core/companies/company'
import { openingContext } from '../../../../../../domains/rrhh/seleccion/services/openings'
import { lookupApplicant } from '../../../../../../domains/rrhh/seleccion/services/lookup-applicant'

export default defineEventHandler(async (event) => {
  const { companyId } = await openingContext(event)
  return lookupApplicant(companyId, organizationId(event), await readBody(event))
})
