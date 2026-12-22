import { attendanceContext } from '../../../../../domains/rrhh/planillas/services/attendance'
import { listSalaries } from '../../../../../domains/rrhh/planillas/services/list-salaries'

export default defineEventHandler(async (event) => {
  const { companyId } = await attendanceContext(event)
  return listSalaries(companyId)
})
