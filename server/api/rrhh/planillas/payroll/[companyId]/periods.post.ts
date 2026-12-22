import { attendanceContext } from '../../../../../domains/rrhh/planillas/services/attendance'
import { savePeriod } from '../../../../../domains/rrhh/planillas/services/save-period'

export default defineEventHandler(async (event) => {
  const { companyId, authorId } = await attendanceContext(event)
  return savePeriod(companyId, authorId, await readBody(event))
})
