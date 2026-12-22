import { loadReviews } from '../repositories/reviews'
import type { ReviewContext } from '../types/review'
import { reviewResult, type ReviewQuestion } from '#shared/utils/performance'

export async function listReviews(context: ReviewContext) {
  const { active, userId } = context
  const [employees, periods, forms, reviews] = await loadReviews(context)
  const templates = forms.map(f => ({ ...f, questions: f.questions as unknown as ReviewQuestion[] }))
  const byId = new Map(templates.map(f => [f.id, f]))
  return {
    today: active.startDate.lte.toISOString().slice(0, 10),
    me: employees.find(e => e.userId === userId)?.id,
    workers: employees.map(e => ({ id: e.id, name: e.fullName, dni: e.dni, ...e.contracts[0]!, branch: e.contracts[0]!.branch.name })),
    periods, forms: templates,
    reviews: reviews.map(r => ({ ...r, result: reviewResult(byId.get(r.formId)!.questions, r) })),
  }
}
