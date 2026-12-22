import { attendanceContext } from '../../../../../domains/rrhh/planillas/services/attendance'
import { listPeriods } from '../../../../../domains/rrhh/planillas/services/list-periods'

export default defineEventHandler(async (event) => {
  const { companyId } = await attendanceContext(event)
  return listPeriods(companyId, getQuery(event))
})
