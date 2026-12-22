import { wellnessContext } from '../../../../domains/rrhh/bienestar/policies/wellness'
import { savePublication } from '../../../../domains/rrhh/comunicaciones/services/save-publication'

export default defineEventHandler(async (event) => {
  const companyId = await wellnessContext(event)
  return savePublication(companyId, await readMultipartFormData(event))
})
