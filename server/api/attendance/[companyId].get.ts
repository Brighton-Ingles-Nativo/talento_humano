import { attendanceContext, attendanceDay } from '../../utils/attendance'

export default defineEventHandler(async (event) => {
  const { companyId } = await attendanceContext(event)
  return attendanceDay(usePrisma(), companyId, String(getQuery(event).date ?? ''))
})
