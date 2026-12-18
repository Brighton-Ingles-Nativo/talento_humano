import { laborContext, vacationDays } from '../../../utils/labor'
import { attendanceDay } from '../../../utils/attendance'
import { courseError } from '../../../utils/courses'
import { limaTime } from '#shared/utils/interviews'

export default defineEventHandler(async (event) => {
  const { companyId, employeeId, manager } = await laborContext(event)
  const query = getQuery(event)
  const manage = query.view === 'gestion'
  if (manage && !manager) courseError('Se requiere acceso de RRHH.', 403)
  const db = usePrisma()
  const month = String(query.month ?? limaTime(new Date()).slice(0, 7))
  if (!/^\d{4}-(0[1-9]|1[012])$/.test(month)) courseError('Mes inválido.')
  const first = new Date(month + '-01')
  const until = new Date(first)
  until.setUTCMonth(until.getUTCMonth() + 1)
  const workers = await db.employmentContract.findMany({
    where: { branch: { companyId }, employee: { companyId }, ...(!manage && { employeeId: employeeId ?? '00000000-0000-0000-0000-000000000000' }) },
    select: { id: true, employeeId: true, employee: { select: { fullName: true, dni: true } }, position: true, startDate: true, endDate: true, area: true },
    orderBy: [{ employee: { fullName: 'asc' } }, { startDate: 'desc' }],
  })
  const selected = query.contract ? workers.find(w => w.id === query.contract) : workers[0]
  if (query.contract && !selected) courseError('Contrato no disponible.', 404)
  const contractId = selected?.id
  const detail = contractId ? await db.employmentContract.findUniqueOrThrow({
    where: { id: contractId }, select: {
      vacationCredit: true,
      requests: { where: { kind: 'VACACIONES' }, orderBy: { start: 'desc' }, select: { id: true, start: true, end: true, reason: true, status: true, reviewer: { select: { name: true } } } },

      documents: { orderBy: { createdAt: 'desc' }, select: { id: true, kind: true, title: true, createdAt: true, receivedAt: true, signedAt: true, signedBy: true, periodId: true } },
    },
  }) : null
  const periods = manage && contractId ? await db.timesheetPeriod.findMany({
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
})
