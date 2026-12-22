import { usePrisma } from '../../../../utils/prisma'
import { salaryProfile, salarySelect } from './payroll'

export async function listSalaries(companyId: string) {
  const contracts = await usePrisma().employmentContract.findMany({
    where: { employee: { companyId }, branch: { companyId } }, select: salarySelect, orderBy: { employee: { fullName: 'asc' } },
  })
  return contracts.map(salaryProfile)
}
