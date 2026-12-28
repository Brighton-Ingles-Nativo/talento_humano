import { usePrisma } from '../../../../utils/prisma'
import { hrError } from '../../validation'
import type { LaborContext } from '../types/context'
import { vacationDays } from '../policies/labor'
import { attendanceDay } from '../../planillas/services/attendance'
import { laborMonth } from '../validations/month'

export async function getLaborRecords(context: LaborContext, query: Record<string, unknown>) {
  const { companyId, employeeId, manager } = context
  const record = query.view === 'expediente'
  const manage = record || query.view === 'gestion'
  if (manage && !manager) hrError('Se requiere acceso de RRHH.', 403)
  if (record && (typeof query.contract !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(query.contract))) hrError('Contrato no disponible.', 400)
  const db = usePrisma()
  const { month, first, until } = laborMonth(query.month)
  const workers = await db.employmentContract.findMany({
    where: { branch: { companyId }, employee: { companyId }, ...(record && { id: String(query.contract) }), ...(!manage && { employeeId: employeeId ?? '00000000-0000-0000-0000-000000000000' }) },
    select: { id: true, employeeId: true, employee: { select: { fullName: true, dni: true } }, position: true, startDate: true, endDate: true, area: true },
    orderBy: [{ employee: { fullName: 'asc' } }, { startDate: 'desc' }],
  })
  const selected = query.contract ? workers.find(w => w.id === query.contract) : workers[0]
  if (query.contract && !selected) hrError('Contrato no disponible.', 404)
  const contractId = selected?.id
  const detail = contractId ? await db.employmentContract.findUniqueOrThrow({
    where: { id: contractId }, select: {
      vacationCredit: true,
      requests: { where: { kind: 'VACACIONES' }, orderBy: { start: 'desc' }, select: { id: true, start: true, end: true, reason: true, status: true, reviewer: { select: { name: true } } } },

      documents: { where: record ? { kind: 'CONTRATO' } : undefined, orderBy: { createdAt: 'desc' }, select: { id: true, kind: true, title: true, createdAt: true, receivedAt: true, signedAt: true, signedBy: true, periodId: true } },
    },
  }) : null
  const periods = manage && !record && contractId ? await db.timesheetPeriod.findMany({
    where: { companyId, status: 'CERRADO', end: { gte: selected!.startDate }, ...(selected!.endDate && { start: { lte: selected!.endDate } }) },
    select: { id: true, start: true, end: true }, orderBy: { start: 'desc' },
  }) : []
  const used = detail?.requests.filter(r => r.status === 'APROBADA').reduce((sum, r) => sum + vacationDays(r.start, r.end), 0) ?? 0
  const days = !manage && contractId ? await attendanceDay(db, companyId, month + '-01', (+until - +first) / 86400000, contractId) : []
  const punches = days.reverse().map(row => ({
    date: row.date, shift: row.label, status: row.status, arrival: row.history[0]?.arrival, departure: row.history[0]?.departure,
    breakStart: row.history[0]?.breakStart, breakEnd: row.history[0]?.breakEnd,
  }))
  return { workers, contractId, detail: detail && { ...detail, punches }, periods, used, manager }
}
