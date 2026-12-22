import { organizationId } from '../../../../../../core/companies/company'
import { openingContext } from '../../../../../../domains/rrhh/seleccion/services/openings'
import { updateConsent } from '../../../../../../domains/rrhh/seleccion/services/update-consent'

export default defineEventHandler(async (event) => {
  const { companyId, userId } = await openingContext(event)
  const id = organizationId(event)
  return updateConsent(companyId, userId, id, await readBody(event))
})
