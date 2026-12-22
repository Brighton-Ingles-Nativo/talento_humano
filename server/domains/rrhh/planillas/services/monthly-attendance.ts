import { usePrisma } from '../../../../utils/prisma'
import { attendanceError } from '../validations/attendance'
import { attendanceSpan } from './attendance'
import { isoDay, validDay } from '#shared/utils/schedules'
import { limaTime } from '#shared/utils/interviews'

export async function monthlyAttendance(companyId: string, query: Record<string, unknown>) {
  const db = usePrisma()
  const requested = query.date
  if (requested && !validDay(requested)) attendanceError('Fecha inválida.')
  const result = await db.attendanceEntry.aggregate({
    where: { contract: { employee: { companyId }, branch: { companyId } } },
    _max: { date: true },
  })
  const latest = result._max.date && isoDay(result._max.date)
  const focus = validDay(requested) ? requested : latest ?? limaTime(new Date()).slice(0, 10)
  return { latest, focus, ...(await attendanceSpan(db, companyId, focus, 'month')) }
}
