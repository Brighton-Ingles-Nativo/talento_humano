import { applicationScope, publishedOpening } from '../../../utils/applications'
import { openingContext } from '../../../utils/openings'

export default defineEventHandler(async (event) => {
  const { companyId } = await openingContext(event)
  const scope = applicationScope(companyId)
  const db = usePrisma()
  const [candidates, openings] = await Promise.all([
    db.candidate.findMany({
      where: { companyId, applications: { some: scope } },
      select: {
        id: true, email: true,
        applications: {
          where: scope,
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
          select: {
            id: true, openingId: true, createdAt: true, status: true, fullName: true, phone: true, talentAuthorizedAt: true,
            opening: { select: { title: true, area: true, branch: { select: { name: true } } } },
            history: { orderBy: { createdAt: 'desc' }, select: {
              id: true, createdAt: true, status: true, note: true, author: { select: { name: true } },
            } },
          },
        },
      },
    }),
    db.opening.findMany({
      where: { ...publishedOpening, branch: { ...publishedOpening.branch, companyId } },
      select: { id: true, title: true, branch: { select: { name: true } } },
      orderBy: { publishedAt: 'desc' },
    }),
  ])
  return {
    candidates: candidates.flatMap(({ applications, ...candidate }) => {
      const latest = applications[0]
      if (!latest) return []
      const authorized = applications.find(a => a.talentAuthorizedAt)
      return [{
        ...candidate, name: latest.fullName, phone: latest.phone, profileId: authorized?.id ?? null,
        applications: applications.map(({ fullName, phone, ...a }) => ({
          ...a, contact: a.talentAuthorizedAt ? { fullName, phone } : null,
        })),
      }]
    }).sort((a, b) => b.applications[0]!.createdAt.getTime() - a.applications[0]!.createdAt.getTime()),
    openings,
  }
})
