import { courseContext } from '../../../utils/courses'
import { reviewResult, type ReviewQuestion } from '#shared/utils/performance'

export default defineEventHandler(async (event) => {
  const { companyId, active, userId } = await courseContext(event)
  const db = usePrisma()
  const [employees, periods, forms, reviews] = await db.$transaction([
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
  const templates = forms.map(f => ({ ...f, questions: f.questions as unknown as ReviewQuestion[] }))
  const byId = new Map(templates.map(f => [f.id, f]))
  return {
    today: active.startDate.lte.toISOString().slice(0, 10),
    me: employees.find(e => e.userId === userId)?.id,
    workers: employees.map(e => ({ id: e.id, name: e.fullName, dni: e.dni, ...e.contracts[0]!, branch: e.contracts[0]!.branch.name })),
    periods, forms: templates,
    reviews: reviews.map(r => ({ ...r, result: reviewResult(byId.get(r.formId)!.questions, r) })),
  }
})
