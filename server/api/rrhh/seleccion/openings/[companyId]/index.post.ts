import { openingContext } from '../../../../../domains/rrhh/seleccion/services/openings'
import { createOpening } from '../../../../../domains/rrhh/seleccion/services/create-opening'

export default defineEventHandler(async (event) => {
  const { companyId, userId } = await openingContext(event)
  const result = await createOpening(companyId, userId, await readBody(event))
  setResponseStatus(event, 201)
  return result
})
