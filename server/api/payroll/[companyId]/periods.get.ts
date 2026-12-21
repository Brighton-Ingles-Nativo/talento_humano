import { attendanceContext } from '../../../utils/attendance'
import { payment } from '../../../utils/payroll'
import { isoDay } from '#shared/utils/schedules'

export default defineEventHandler(async (event) => {
  const { companyId } = await attendanceContext(event)
  const db = usePrisma()
  const all = await db.timesheetPeriod.findMany({
    where: { companyId }, orderBy: { start: 'desc' },
    select: { id: true, start: true, end: true, frequency: true, status: true },
  })
  const items = all.map(p => ({ ...p, start: isoDay(p.start), end: isoDay(p.end) }))
  const periods = items.filter(p => p.status === 'CERRADO')
  const requested = getQuery(event).id
  const id = periods.find(p => p.id === requested)?.id ?? periods[0]?.id
  return { periods, pending: items.filter(p => p.status !== 'CERRADO'),
    selected: id ? await payment(db, companyId, id) : null }
})
