import { openingContext } from '../../../../../domains/rrhh/seleccion/services/openings'
import { listHires } from '../../../../../domains/rrhh/seleccion/services/list-hires'

export default defineEventHandler(async (event) => {
  const { companyId } = await openingContext(event)
  return listHires(companyId)
})
