import { usePrisma } from '../../../../utils/prisma'
import type { DeliveryKind } from '../types/delivery'

export function countPending(userId: string, companyId: string, kind: DeliveryKind, now: Date) {
  return usePrisma().delivery.count({
    where: {
      done: false, employee: { companyId, userId },
      publication: { companyId, kind, start: { lte: now }, OR: [{ end: null }, { end: { gt: now } }] },
    },
  })
}
