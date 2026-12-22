import { usePrisma } from '../../../../utils/prisma'
export function loadOpenings(companyId: string) {
  const db = usePrisma()
  return Promise.all([
    db.branch.findMany({
      where: { companyId, active: true, company: { active: true } },
      select: { id: true, name: true, areas: { select: { name: true }, orderBy: { name: 'asc' } } }, orderBy: { name: 'asc' },
    }),
    db.opening.findMany({
      where: { branch: { companyId } },
      include: { branch: { select: { name: true } }, _count: { select: { applications: true } } }, orderBy: { createdAt: 'desc' },
    }),
  ])
}
