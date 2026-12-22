import { countPending } from '../repositories/deliveries'

export async function pendingPublications(userId: string, companyId: string) {
  const now = new Date()
  const [survey, notice] = await Promise.all([countPending(userId, companyId, 'survey', now), countPending(userId, companyId, 'notice', now)])
  return { companyId, survey, notice }
}
