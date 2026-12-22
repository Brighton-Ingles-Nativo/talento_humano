import { usePrisma } from '../../../../utils/prisma'
import type { ReviewContext } from '../types/review'

export function loadReviews({ companyId, active }: ReviewContext) {
  const db = usePrisma()
  return db.$transaction([
    db.employee.findMany({
      where: { companyId, contracts: { some: active } }, orderBy: { fullName: 'asc' },
      select: { id: true, userId: true, fullName: true, dni: true, contracts: {
        where: active, orderBy: { startDate: 'desc' }, take: 1,
        select: { position: true, area: true, supervisorId: true, branch: { select: { name: true } } },
      } },
    }),
    db.reviewPeriod.findMany({ where: { companyId }, orderBy: { start: 'desc' } }),
    db.reviewForm.findMany({ where: { companyId }, orderBy: { title: 'asc' } }),
    db.workerReview.findMany({
      where: { period: { companyId } }, orderBy: { employee: { fullName: 'asc' } },
      include: { upward: { include: { employee: { select: { fullName: true } } } }, employee: { select: { fullName: true, dni: true } }, supervisor: { select: { fullName: true } } },
    }),
  ])
}
