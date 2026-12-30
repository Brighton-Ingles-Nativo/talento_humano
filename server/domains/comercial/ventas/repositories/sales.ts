import { usePrisma } from '../../../../utils/prisma'

export const sellable = (companyId: string) => ({ companyId, sale: null, inventoryStatus: 'Disponible', review: false })
const lotFields = { id: true, project: true, stage: true, block: true, number: true, area: true, price: true }
export const availableLots = (companyId: string) => usePrisma().propertyLot.findMany({
  where: sellable(companyId), select: lotFields, orderBy: [{ project: 'asc' }, { stage: 'asc' }, { block: 'asc' }, { number: 'asc' }],
})

export const sales = (companyId: string, advisorId?: string, legal = false) => usePrisma().propertySale.findMany({
  where: { lot: { companyId }, buyer: { companyId }, ...(advisorId ? { advisorId } : { soldAt: { not: null } }) },
  include: {
    advisor: { select: { name: true } }, buyer: true, lot: { select: lotFields },
    contract: { select: { version: true, status: true, content: legal,
      revisions: legal && { orderBy: { version: 'desc' }, include: { author: { select: { name: true } } } } } },
    files: legal && { select: { id: true, name: true, createdAt: true }, orderBy: { createdAt: 'desc' } },
    payments: { select: { paidOn: true, amount: true, reference: true }, orderBy: { paidOn: 'desc' } },
  },
  orderBy: { createdAt: 'desc' },
})
