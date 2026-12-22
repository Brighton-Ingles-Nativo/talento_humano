import type { SaveSalaryInput } from '../types/inputs'
import { usePrisma } from '../../../../utils/prisma'
import { attendanceError } from '../validations/attendance'
import { payrollConflict, salarySelect } from './payroll'
import { validDay } from '#shared/utils/schedules'

export async function saveSalary(companyId: string, authorId: string, body: SaveSalaryInput) {
  const amount = String(body?.amount ?? '').trim()
  const reason = typeof body?.reason === 'string' ? body.reason.trim() : ''
  if (!validDay(body?.date) || !/^\d{1,10}(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0
    || !reason || reason.length > 500 || typeof body.id !== 'string' || !/^[a-f0-9-]{36}$/i.test(body.id)) {
    attendanceError('Revisa el sueldo, la vigencia y el motivo.')
  }
  const effective = new Date(body.date)
  try {
    return await usePrisma().$transaction(async (tx) => {
      const contract = await tx.employmentContract.findFirst({
        where: { id: body.id, employee: { companyId }, branch: { companyId } }, select: salarySelect,
      })
      if (!contract) attendanceError('Contrato no disponible.', 404)
      if (contract.salaryChanges.length !== body.version) attendanceError('El sueldo cambió. Actualiza la ficha.', 409)
      if (effective < contract.startDate || (contract.endDate && effective > contract.endDate)) attendanceError('La fecha está fuera del contrato.')
      const current = contract.salaryChanges.find(s => s.effective <= effective)?.amount ?? contract.monthlySalary
      if (current.equals(amount)) attendanceError('El sueldo indicado ya está vigente en esa fecha.')
      const next = contract.salaryChanges.filter(s => s.effective > effective).at(-1)
      const periods = await tx.timesheetPeriod.findMany({
        where: { companyId, end: { gte: effective }, start: { lt: next?.effective, lte: contract.endDate ?? undefined } },
        select: { payEvents: { orderBy: { version: 'desc' }, take: 1, select: { status: true } } },
      })
      if (periods.some(p => p.payEvents[0]?.status === 'CERRADO')) attendanceError('El cambio afecta un periodo de pago cerrado. Reábrelo primero.', 409)
      return tx.salaryChange.create({ data: { contractId: contract.id, amount, effective, reason, authorId }, select: { id: true } })
    }, { isolationLevel: 'Serializable' })
  }
  catch (error) { payrollConflict(error) }
}
