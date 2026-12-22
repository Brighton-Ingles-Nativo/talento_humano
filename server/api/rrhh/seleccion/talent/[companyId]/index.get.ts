import { openingContext } from '../../../../../domains/rrhh/seleccion/services/openings'
import { talentPool } from '../../../../../domains/rrhh/seleccion/services/talent-pool'

export default defineEventHandler(async (event) => {
  const { companyId } = await openingContext(event)
  return talentPool(companyId)
})
