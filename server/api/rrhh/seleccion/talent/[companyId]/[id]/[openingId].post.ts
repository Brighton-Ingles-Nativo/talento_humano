import { registerApplication } from '../../../../../../domains/rrhh/seleccion/services/applications'
import { organizationId } from '../../../../../../core/companies/company'
import { openingContext } from '../../../../../../domains/rrhh/seleccion/services/openings'

export default defineEventHandler(async (event) => {
  const staff = await openingContext(event)
  const result = await registerApplication(organizationId(event, 'openingId'), { staff, sourceId: organizationId(event) })
  setResponseStatus(event, 201)
  return result
})
