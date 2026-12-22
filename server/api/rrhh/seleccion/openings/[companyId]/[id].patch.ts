import { openingContext } from '../../../../../domains/rrhh/seleccion/services/openings'
import { organizationId } from '../../../../../core/companies/company'
import { changeOpeningStatus } from '../../../../../domains/rrhh/seleccion/services/change-opening-status'

export default defineEventHandler(async (event) => {
  const { companyId, userId } = await openingContext(event)
  const id = organizationId(event)
  return changeOpeningStatus(companyId, userId, id, await readBody(event))
})
