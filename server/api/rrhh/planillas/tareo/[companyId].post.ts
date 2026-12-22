import { attendanceContext } from '../../../../domains/rrhh/planillas/services/attendance'
import { saveTimesheet } from '../../../../domains/rrhh/planillas/services/save-timesheet'

export default defineEventHandler(async (event) => {
  const { companyId, authorId } = await attendanceContext(event)
  return saveTimesheet(companyId, authorId, await readBody(event))
})
