import { attendanceContext } from '../../../../../domains/rrhh/planillas/services/attendance'
import { weeklyAttendance } from '../../../../../domains/rrhh/planillas/services/weekly-attendance'

export default defineEventHandler(async (event) => {
  const { companyId } = await attendanceContext(event)
  return weeklyAttendance(companyId, getQuery(event))
})
