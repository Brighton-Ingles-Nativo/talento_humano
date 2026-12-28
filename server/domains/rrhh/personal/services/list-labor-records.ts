import { usePrisma } from '../../../../utils/prisma'
import { limaTime } from '#shared/utils/interviews'
import { hrError } from '../../validation'
import { vacationDays } from '../policies/labor'
import type { LaborContext } from '../types/context'

export async function listLaborRecords({ companyId, manager }: LaborContext) {
  if (!manager) hrError('Se requiere acceso de RRHH.', 403)
  const today = limaTime(new Date()).slice(0, 10)
  const contracts = await usePrisma().employmentContract.findMany({
    where: { branch: { companyId }, employee: { companyId } },
    orderBy: [{ employee: { fullName: 'asc' } }, { startDate: 'desc' }, { id: 'asc' }],
    select: {
      id: true, area: true, position: true, contractType: true, startDate: true, endDate: true, vacationCredit: true,
      branch: { select: { id: true, name: true } },
      employee: { select: { fullName: true, dni: true } },
      documents: { where: { kind: 'CONTRATO' }, select: { signedAt: true } },
      requests: { where: { kind: 'VACACIONES', status: { in: ['APROBADA', 'PENDIENTE'] } }, select: { start: true, end: true, status: true } },
    },
  })
  return contracts.map(({ documents, requests, vacationCredit, startDate, endDate, ...row }) => {
    const start = startDate.toISOString().slice(0, 10)
    const end = endDate?.toISOString().slice(0, 10)
    const used = requests.reduce((sum, r) => r.status === 'APROBADA' ? sum + vacationDays(r.start, r.end) : sum, 0)
    return {
      ...row, start, end,
      state: start > today ? 'Por iniciar' : end && end < today ? 'Finalizado' : 'Vigente',
      documents: documents.length,
      unsigned: documents.filter(d => !d.signedAt).length,
      pending: requests.filter(r => r.status === 'PENDIENTE').length,
      balance: vacationCredit - used,
    }
  })
}
