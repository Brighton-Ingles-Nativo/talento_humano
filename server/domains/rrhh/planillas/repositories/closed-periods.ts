import type { Prisma } from '../../../../generated/prisma/client'

export function findClosedPeriods(db: Prisma.TransactionClient, companyId: string, start: Date, end?: Date | null, limit?: number) {
  return db.timesheetPeriod.findMany({
    where: { companyId, status: 'CERRADO', end: { gte: start }, ...(end && { start: { lte: end } }) },
    select: { start: true, end: true },
    orderBy: { start: 'asc' },
    take: limit,
  })
}
