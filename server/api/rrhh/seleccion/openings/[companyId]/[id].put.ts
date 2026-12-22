import { openingContext } from '../../../../../domains/rrhh/seleccion/services/openings'
import { organizationId } from '../../../../../core/companies/company'
import { editOpening } from '../../../../../domains/rrhh/seleccion/services/edit-opening'

export default defineEventHandler(async (event) => {
  const { companyId } = await openingContext(event)
  const id = organizationId(event)
  return editOpening(companyId, id, await readBody(event))
})
