import { attendanceContext } from '../../../../domains/rrhh/planillas/services/attendance'
import { saveAttendance } from '../../../../domains/rrhh/planillas/services/save-attendance'

export default defineEventHandler(async (event) => {
  const { companyId, authorId } = await attendanceContext(event)
  return saveAttendance(companyId, authorId, await readBody(event))
})
