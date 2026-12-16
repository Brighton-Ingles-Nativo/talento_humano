import { applicationScope } from '../../../utils/applications'
import { openingContext } from '../../../utils/openings'

export default defineEventHandler(async (event) => {
  const { companyId } = await openingContext(event)
  const rows = await usePrisma().application.findMany({
    where: { ...applicationScope(companyId), status: { in: ['SELECCIONADA', 'CONTRATADA'] } },
    select: {
      id: true, fullName: true, phone: true, status: true, openingId: true,
      candidate: { select: { email: true } },
      opening: { select: {
        title: true, area: true, branchId: true, vacancies: true, filled: true,
        branch: { select: { name: true, active: true, company: { select: { active: true } } } },
      } },
      contract: { select: {
        employee: { select: { fullName: true } }, contractType: true, position: true, area: true, branchId: true,
        branch: { select: { name: true } }, startDate: true, endDate: true, createdAt: true,
      } },
      history: { where: { status: 'SELECCIONADA' }, orderBy: { createdAt: 'desc' }, take: 1, select: { createdAt: true } },
    },
    orderBy: { createdAt: 'desc' },
  })
  return rows.map(({ opening, contract, history, ...applicant }) => ({
    ...applicant,
    fullName: contract?.employee.fullName ?? applicant.fullName,
    selectedAt: history[0]?.createdAt ?? null,
    job: {
      title: contract?.position ?? opening.title, area: contract?.area ?? opening.area,
      branch: contract?.branch.name ?? opening.branch.name, branchId: contract?.branchId ?? opening.branchId,
      active: opening.branch.active && opening.branch.company.active,
      available: opening.vacancies - opening.filled,
    },
    contract: contract ? {
      type: contract.contractType, start: contract.startDate.toISOString().slice(0, 10),
      end: contract.endDate?.toISOString().slice(0, 10) ?? null, createdAt: contract.createdAt,
    } : null,
  }))
})
