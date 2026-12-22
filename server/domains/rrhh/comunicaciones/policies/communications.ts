import { limaTime } from '#shared/utils/interviews'

export function recipientScope(companyId: string) {
  const today = new Date(limaTime(new Date()).slice(0, 10))
  return { branch: { companyId }, startDate: { lte: today }, OR: [{ endDate: null }, { endDate: { gte: today } }] }
}
