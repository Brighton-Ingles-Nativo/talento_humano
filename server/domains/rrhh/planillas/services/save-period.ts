import type { SavePeriodInput } from '../types/inputs'
import { usePrisma } from '../../../../utils/prisma'
import { attendanceError } from '../validations/attendance'
import { payment, payrollConflict } from './payroll'
import { breakdown, canUseMonthly, cents, fields, summarize, type Amounts } from '#shared/utils/payroll'

function validateAmounts(value: unknown) {
  const amounts = {} as Amounts
  for (const key of fields) {
    const raw = (value as Record<string, unknown> | null)?.[key]
    const parsed = typeof raw === 'string' ? cents(raw) : null
    if (parsed === null) attendanceError('Usa importes positivos o cero con hasta dos decimales.')
    amounts[key] = parsed
  }
  if (breakdown(amounts).net < 0) attendanceError('Los descuentos superan los ingresos.')
  return amounts
}

export async function savePeriod(companyId: string, authorId: string, body: SavePeriodInput) {
  if (typeof body?.id !== 'string' || !/^[a-f0-9-]{36}$/i.test(body.id)) attendanceError('Periodo inválido.')
  try {
    return await usePrisma().$transaction(async (tx) => {
      const p = await payment(tx, companyId, body.id)
      if (p.status !== body.status || p.version !== body.version || p.fingerprint !== body.fingerprint) {
        attendanceError('Los datos cambiaron. Actualiza el periodo antes de continuar.', 409)
      }
      const { action } = body
      let status = 'ABIERTO'
      let reason = ''
      if (action === 'save' && p.status === 'ABIERTO') {
        const row = p.rows.find(r => r.id === body.contract)
        if (!row) attendanceError('El contrato no pertenece al periodo.', 409)
        const note = typeof body.note === 'string' ? body.note.trim() : ''
        if (note.length > 500) attendanceError('La observación supera los 500 caracteres.')
        row.amounts = validateAmounts(body.amounts)
        row.note = note
        row.confirmed = true
        reason = 'Importes confirmados · ' + row.name
      }
      else if (action === 'monthly' && p.status === 'ABIERTO') {
        const eligible = p.rows.filter(canUseMonthly)
        if (!eligible.length) attendanceError('No hay sueldos mensuales pendientes sin incidencias.', 409)
        for (const row of eligible) {
          row.amounts = { base: row.monthlyBase!, bonus: 0, commission: 0, overtime: 0, delay: 0, absence: 0, other: 0 }
          row.confirmed = true
        }
        reason = 'Sueldos mensuales confirmados sin ajustes · ' + eligible.length
      }
      else if (action === 'review' && p.status === 'ABIERTO') {
        if (!p.rows.length || summarize(p.rows).count !== p.rows.length) attendanceError('Confirma los importes de todos los trabajadores.', 409)
        status = 'REVISADO'
        reason = 'Enviado a revisión'
      }
      else if (action === 'edit' && p.status === 'REVISADO') {
        reason = 'Devuelto a preparación'
      }
      else if (action === 'close' && p.status === 'REVISADO') {
        if (!p.rows.length || summarize(p.rows).count !== p.rows.length) attendanceError('Hay importes pendientes.', 409)
        status = 'CERRADO'
      }
      else if (action === 'reopen' && p.status === 'CERRADO') {
        reason = typeof body.reason === 'string' ? body.reason.trim() : ''
        if (!reason || reason.length > 500) attendanceError('Indica el motivo de reapertura.')
        if (await tx.laborDocument.count({ where: { periodId: p.id, kind: 'BOLETA' } })) {
          attendanceError('El periodo ya tiene boletas publicadas.', 409)
        }
      }
      else attendanceError('La acción no corresponde al estado actual.', 409)
      return tx.payPeriodEvent.create({
        data: { periodId: p.id, version: p.version + 1, status, authorId, reason: reason.slice(0, 500),
          fingerprint: p.fingerprint, snapshot: p.rows },
        select: { status: true },
      })
    }, { isolationLevel: 'Serializable' })
  }
  catch (error) { payrollConflict(error) }
}
