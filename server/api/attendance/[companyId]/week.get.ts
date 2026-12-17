import { attendanceContext, attendanceDay, attendanceError } from '../../../utils/attendance'
import { isoDay, monday, moveDay, validDay } from '#shared/utils/schedules'
import { limaTime } from '#shared/utils/interviews'

export default defineEventHandler(async (event) => {
  const { companyId } = await attendanceContext(event)
  const db = usePrisma()
  const requested = getQuery(event).date
  if (requested && !validDay(requested)) attendanceError('Fecha inválida.')
  const result = await db.attendanceEntry.aggregate({
    where: { contract: { employee: { companyId }, branch: { companyId } } },
    _max: { date: true },
  })
  const latest = result._max.date && isoDay(result._max.date)
  const focus = validDay(requested) ? requested : latest ?? limaTime(new Date()).slice(0, 10)
  const start = monday(focus)
  const closed = await db.timesheetPeriod.findMany({
    where: { companyId, status: 'CERRADO', start: { lte: new Date(moveDay(start, 6)) }, end: { gte: new Date(start) } },
    select: { start: true, end: true },
  })
  const rows = await attendanceDay(db, companyId, start, true)
  return { latest, focus, start, rows: rows.map(r => ({
    ...r, locked: closed.some(p => r.date >= isoDay(p.start) && r.date <= isoDay(p.end)),
  })) }
})
