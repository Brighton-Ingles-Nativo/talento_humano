import { openingContext } from '../../../../../domains/rrhh/seleccion/services/openings'
import { listApplications } from '../../../../../domains/rrhh/seleccion/services/list-applications'

export default defineEventHandler(async (event) => {
  const { companyId } = await openingContext(event)
  return listApplications(companyId)
})
