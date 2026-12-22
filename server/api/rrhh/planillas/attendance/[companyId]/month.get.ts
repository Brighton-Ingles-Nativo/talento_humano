import { attendanceContext } from '../../../../../domains/rrhh/planillas/services/attendance'
import { monthlyAttendance } from '../../../../../domains/rrhh/planillas/services/monthly-attendance'

export default defineEventHandler(async (event) => {
  const { companyId } = await attendanceContext(event)
  return monthlyAttendance(companyId, getQuery(event))
})
