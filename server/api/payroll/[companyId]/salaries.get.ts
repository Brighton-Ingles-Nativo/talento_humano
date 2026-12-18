import { attendanceContext } from '../../../utils/attendance'
import { salaryProfile, salarySelect } from '../../../utils/payroll'

export default defineEventHandler(async (event) => {
  const { companyId } = await attendanceContext(event)
  const contracts = await usePrisma().employmentContract.findMany({
    where: { employee: { companyId }, branch: { companyId } }, select: salarySelect, orderBy: { employee: { fullName: 'asc' } },
  })
  return contracts.map(salaryProfile)
})
