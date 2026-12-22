import { openingContext } from '../../../../../domains/rrhh/seleccion/services/openings'
import { listOpenings } from '../../../../../domains/rrhh/seleccion/services/list-openings'

export default defineEventHandler(async (event) => {
  const { companyId } = await openingContext(event)
  return listOpenings(companyId)
})
