import { findClosedPeriods } from '../repositories/closed-periods'
import type { Prisma } from '../../../../generated/prisma/client'
import { isoDay } from '#shared/utils/schedules'

export async function checkPeriod(db: Prisma.TransactionClient, companyId: string, start: Date, end?: Date | null) {
  const [closed] = await findClosedPeriods(db, companyId, start, end, 1)
  if (closed) throw createError({ statusCode: 409, message: 'Tareo cerrado del ' + isoDay(closed.start) + ' al ' + isoDay(closed.end) + '. Reabre el periodo antes de modificarlo.' })
}

export async function checkPunchDates(db: Prisma.TransactionClient, companyId: string, dates: Set<string>) {
  if (!dates.size) return
  const sorted = [...dates].sort()
  const periods = await findClosedPeriods(db, companyId, new Date(sorted[0]!), new Date(sorted.at(-1)!))
  for (const period of periods) {
    const from = isoDay(period.start)
    const to = isoDay(period.end)
    const locked = sorted.find(d => d >= from && d <= to)
    if (locked) throw createError({ statusCode: 409, message: 'La fecha ' + locked + ' pertenece a un tareo cerrado.' })
  }
}
