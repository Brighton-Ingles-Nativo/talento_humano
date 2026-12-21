import { openingContext } from '../../../utils/openings'

export default defineEventHandler(async (event) => {
  const { companyId } = await openingContext(event)
  const db = usePrisma()
  const [branches, openings] = await Promise.all([
    db.branch.findMany({
      where: { companyId, active: true, company: { active: true } },
      select: { id: true, name: true, areas: { select: { name: true }, orderBy: { name: 'asc' } } }, orderBy: { name: 'asc' },
    }),
    db.opening.findMany({
      where: { branch: { companyId } },
      include: { branch: { select: { name: true } }, _count: { select: { applications: true } } }, orderBy: { createdAt: 'desc' },
    }),
  ])
  return { companyId, branches, openings }
})
