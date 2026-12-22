import { activityBalance } from './budget'
import { usePrisma } from '../../../../utils/prisma'
import { limaTime } from '#shared/utils/interviews'

export async function listActivities(companyId: string) {
  const db = usePrisma()
  const today = limaTime(new Date()).slice(0, 10)
  const date = new Date(today)
  const [workers, activities] = await Promise.all([
    db.employee.findMany({
      where: { companyId, contracts: { some: { branch: { companyId }, startDate: { lte: date }, OR: [{ endDate: null }, { endDate: { gte: date } }] } } },
      select: { id: true, fullName: true, dni: true }, orderBy: { fullName: 'asc' },
    }),
    db.wellnessActivity.findMany({
      where: { companyId }, orderBy: { date: 'desc' },
      include: { employee: { select: { fullName: true } }, entries: { omit: { path: true }, orderBy: { date: 'desc' } } },
    }),
  ])
  return { today, workers, activities: activities.map(a => ({ ...a, ...activityBalance(a) })) }
}
