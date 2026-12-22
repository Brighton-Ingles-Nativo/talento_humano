import { wellnessContext } from '../../../../domains/rrhh/bienestar/policies/wellness'
import { saveActivity } from '../../../../domains/rrhh/bienestar/services/save-activity'

export default defineEventHandler(async (event) => {
  const companyId = await wellnessContext(event)
  return saveActivity(companyId, await readMultipartFormData(event))
})
