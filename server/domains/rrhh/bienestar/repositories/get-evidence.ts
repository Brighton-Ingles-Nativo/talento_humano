import { usePrisma } from '../../../../utils/prisma'
export function findEvidence(companyId: string, id: string) {
  return usePrisma().wellnessEntry.findFirst({ where: { id, activity: { companyId } }, select: { path: true } })
}
