import { attendanceContext, getDailyAttendance } from '../../../../domains/rrhh/planillas/services/attendance'

export default defineEventHandler(async (event) => {
  const { companyId } = await attendanceContext(event)
  return getDailyAttendance(companyId, String(getQuery(event).date ?? ''))
})
