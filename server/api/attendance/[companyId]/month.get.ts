import { attendanceContext, attendanceError, attendanceSpan } from '../../../utils/attendance'
import { isoDay, validDay } from '#shared/utils/schedules'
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
  return { latest, focus, ...(await attendanceSpan(db, companyId, focus, 'month')) }
})
