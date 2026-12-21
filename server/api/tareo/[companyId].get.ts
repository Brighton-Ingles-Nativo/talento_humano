import { attendanceContext, attendanceError } from '../../utils/attendance'
import { calculateTareo, eventSelect } from '../../utils/tareo'
import { isoDay } from '#shared/utils/schedules'
import { closingConditions, type Timesheet } from '#shared/utils/tareo'
import { limaTime } from '#shared/utils/interviews'

export default defineEventHandler(async (event) => {
  const { companyId } = await attendanceContext(event)
  const id = getQuery(event).id
  const db = usePrisma()
  const periods = await db.timesheetPeriod.findMany({
    where: { companyId }, orderBy: { start: 'desc' },
    select: { id: true, start: true, end: true, frequency: true, status: true, version: true },
  })
  const selected = id ? periods.find(p => p.id === id) : periods[0]
  if (id && !selected) attendanceError('Periodo no disponible.', 404)
  const period = selected && await db.timesheetPeriod.findFirst({
    where: { id: selected.id, companyId },
    include: { events: { orderBy: { createdAt: 'desc' }, select: eventSelect } },
  })
  const report = !period ? null : period.status === 'CERRADO'
    ? period.snapshot as unknown as Timesheet
    : await calculateTareo(db, companyId, period)
  return {
    periods: periods.map(p => ({ ...p, start: isoDay(p.start), end: isoDay(p.end) })),
    selected: selected?.id, events: period?.events ?? [], report,
    conditions: report && period ? closingConditions(report, isoDay(period.end), limaTime(new Date())) : null,
    changed: !!period?.fingerprint && report?.fingerprint !== period.fingerprint,
  }
})
