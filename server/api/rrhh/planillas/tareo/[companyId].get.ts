import { attendanceContext } from '../../../../domains/rrhh/planillas/services/attendance'
import { getTimesheet } from '../../../../domains/rrhh/planillas/services/get-timesheet'

export default defineEventHandler(async (event) => {
  const { companyId } = await attendanceContext(event)
  return getTimesheet(companyId, getQuery(event))
})
