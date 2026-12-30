import { usePrisma } from '../../../../utils/prisma'

export const contractSale = (companyId: string, id: string) => usePrisma().propertySale.findFirst({
  where: { id, soldAt: { not: null }, lot: { companyId } }, select: { contract: true },
})
