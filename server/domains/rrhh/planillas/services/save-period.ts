import type { SavePeriodInput } from '../types/inputs'
import { usePrisma } from '../../../../utils/prisma'
import { attendanceError } from '../validations/attendance'
import { payment, payrollConflict } from './payroll'
import { paySteps } from '#shared/utils/payroll'

export async function savePeriod(companyId: string, authorId: string, body: SavePeriodInput) {
  if (typeof body?.id !== 'string' || !/^[a-f0-9-]{36}$/i.test(body.id)) attendanceError('Periodo inválido.')
  try {
    return await usePrisma().$transaction(async (tx) => {
      const p = await payment(tx, companyId, body.id)
      const reopen = p.status === 'CERRADO'
      const status = reopen ? 'ABIERTO' : paySteps[paySteps.findIndex(s => s === p.status) + 1]
      if (!status || p.status !== body.status || p.version !== body.version || p.fingerprint !== body.fingerprint) {
        attendanceError('Los datos cambiaron. Actualiza el periodo antes de continuar.', 409)
      }
      const reason = reopen && typeof body.reason === 'string' ? body.reason.trim() : ''
      if (reopen && (!reason || reason.length > 500)) attendanceError('Indica el motivo de reapertura.')
      return tx.payPeriodEvent.create({
        data: { periodId: p.id, version: p.version + 1, status, authorId, reason,
          fingerprint: p.fingerprint, snapshot: status === 'CERRADO' ? p.rows : undefined },
        select: { status: true },
      })
    }, { isolationLevel: 'Serializable' })
  }
  catch (error) { payrollConflict(error) }
}
