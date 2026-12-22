import { attendanceContext } from '../../../../../domains/rrhh/planillas/services/attendance'
import { saveSalary } from '../../../../../domains/rrhh/planillas/services/save-salary'

export default defineEventHandler(async (event) => {
  const { companyId, authorId } = await attendanceContext(event)
  return saveSalary(companyId, authorId, await readBody(event))
})
