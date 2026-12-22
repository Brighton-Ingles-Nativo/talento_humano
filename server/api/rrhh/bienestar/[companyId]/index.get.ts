import { wellnessContext } from '../../../../domains/rrhh/bienestar/policies/wellness'
import { listActivities } from '../../../../domains/rrhh/bienestar/services/list-activities'

export default defineEventHandler(async (event) => {
  const companyId = await wellnessContext(event)
  return listActivities(companyId)
})
