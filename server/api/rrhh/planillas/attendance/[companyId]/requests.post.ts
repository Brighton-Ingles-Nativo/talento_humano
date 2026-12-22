import { attendanceContext } from '../../../../../domains/rrhh/planillas/services/attendance'
import { saveRequest } from '../../../../../domains/rrhh/planillas/services/save-request'

export default defineEventHandler(async (event) => {
  const { companyId, authorId } = await attendanceContext(event)
  return saveRequest(companyId, authorId, await readMultipartFormData(event))
})
