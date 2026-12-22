import { usePrisma } from '../../../../utils/prisma'
import { openingFields } from '../validations/opening'

export async function createOpening(companyId: string, userId: string, body: Record<string, unknown>) {
  const data = await openingFields(body, companyId)
  return usePrisma().opening.create({ data: { ...data, creatorId: userId }, select: { id: true } })
}
