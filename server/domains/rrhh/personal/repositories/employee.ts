import { usePrisma } from '../../../../utils/prisma'

export function findCompanyEmployee(companyId: string, userId: string) {
  return usePrisma().employee.findFirst({ where: { companyId, userId, company: { active: true } }, select: { id: true } })
}
