import { applicationScope, publishedOpening } from '../../../utils/applications'
import { openingContext } from '../../../utils/openings'

export default defineEventHandler(async (event) => {
  const { companyId } = await openingContext(event)
  const db = usePrisma()
  const [openings, applications, interviewers] = await Promise.all([
    db.opening.findMany({
      where: { branch: { companyId } },
      select: { id: true, title: true, area: true, branchId: true, vacancies: true, filled: true, status: true, branch: { select: { name: true, active: true, company: { select: { active: true } } } } },
      orderBy: { createdAt: 'desc' },
    }),
    db.application.findMany({
      where: applicationScope(companyId),
      select: {
        id: true, candidateId: true, openingId: true, fullName: true, phone: true, status: true, createdAt: true, source: true, talentAuthorizedAt: true,
        candidate: { select: { email: true } },
        interviews: {
          orderBy: { scheduledAt: 'desc' },
          select: {
            id: true, applicationId: true, scheduledAt: true, mode: true, location: true, notes: true,
            status: true, result: true, feedback: true, version: true,
            interviewer: { select: { id: true, name: true } },
          },
        },
        contract: { select: { employeeId: true, position: true, area: true, startDate: true, endDate: true, contractType: true, branch: { select: { name: true } } } },
        history: { orderBy: { createdAt: 'desc' }, select: { id: true, status: true, note: true, createdAt: true, author: { select: { name: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    db.user.findMany({ where: { active: true }, select: { id: true, name: true, username: true }, orderBy: { name: 'asc' } }),
  ])
  return {
    interviewers,
    openings: openings.map(o => ({
      id: o.id, title: o.title, branch: o.branch.name,
      area: o.area, branchId: o.branchId, available: o.vacancies - o.filled,
      accepting: o.status === publishedOpening.status && o.branch.active && o.branch.company.active,
    })),
    applications,
  }
})
