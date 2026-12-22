import { openingContext } from '../../../../../domains/rrhh/seleccion/services/openings'
import { countHires } from '../../../../../domains/rrhh/seleccion/services/count-hires'

export default defineEventHandler(async (event) => {
  const { companyId } = await openingContext(event)
  return countHires(companyId)
})
