import type { Prisma } from '../../../../generated/prisma/client'

export const payableSale = (tx: Prisma.TransactionClient, companyId: string, id: string) => tx.propertySale.findFirst({
  where: { id, lot: { companyId }, soldAt: { not: null } },
  select: { total: true, payments: { select: { amount: true } } },
})
