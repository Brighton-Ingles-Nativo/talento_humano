import { usePrisma } from '../../../../utils/prisma'
import type { Scope } from '../types/sale'

export function inventory({ companyId }: Scope) {
  return usePrisma().propertyLot.findMany({
    where: { companyId }, orderBy: [{ project: 'asc' }, { stage: 'asc' }, { block: 'asc' }, { number: 'asc' }],
    select: { id: true, project: true, block: true, stage: true, number: true, coordinates: true,
      area: true, price: true, inventoryStatus: true, review: true, sale: { select: {
        id: true, advisorId: true, soldAt: true, buyer: { select: { name: true, id: true } },
      } } },
  })
}

export function portfolio({ companyId, userId: advisorId }: Scope) {
  return usePrisma().saleBuyer.findMany({
    where: { companyId, OR: [{ contacts: { some: { advisorId } } }, { sales: { some: { advisorId } } }] },
    orderBy: { name: 'asc' },
    include: {
      contacts: { where: { advisorId }, orderBy: { createdAt: 'desc' }, include: { lot: { select: { block: true, number: true, stage: true } } } },
      sales: { where: { advisorId }, select: { soldAt: true, lot: { select: { project: true, stage: true, block: true, number: true } } } },
    },
  })
}
