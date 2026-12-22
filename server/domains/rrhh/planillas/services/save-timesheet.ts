import type { SaveTimesheetInput } from '../types/inputs'
import { usePrisma } from '../../../../utils/prisma'
import { attendanceError } from '../validations/attendance'
import { calculateTareo, eventSelect } from './tareo'
import { closingConditions, periodDates } from '#shared/utils/tareo'
import { limaTime } from '#shared/utils/interviews'
import { isoDay } from '#shared/utils/schedules'

export async function saveTimesheet(companyId: string, authorId: string, body: SaveTimesheetInput) {
  const action = body?.action
  const reason = typeof body?.reason === 'string' ? body.reason.trim() : ''
  if (!['ABRIR', 'EDITAR', 'ELIMINAR', 'VALIDAR', 'APROBAR', 'CERRAR', 'REABRIR', 'REVISAR'].includes(action)) attendanceError('Acción inválida.')
  if (['REABRIR', 'REVISAR'].includes(action) && (!reason || reason.length > 500)) attendanceError('Indica el motivo de la decisión.')
  try {
    return await usePrisma().$transaction(async (tx) => {
      const editing = action === 'EDITAR' || action === 'ELIMINAR'
      if (action !== 'ABRIR' && (typeof body.id !== 'string' || !/^[\da-f-]{36}$/i.test(body.id))) attendanceError('Periodo inválido.')
      const current = editing ? await tx.timesheetPeriod.findFirst({
        where: { companyId, id: body.id, status: 'ABIERTO', payEvents: { none: {} }, events: { none: { action: 'CERRAR' } } },
      }) : null
      if (editing) {
        if (!current || current.version !== body.version) attendanceError('Actualiza el tareo. Solo se pueden modificar periodos abiertos sin cierres anteriores.', 409)
        if (action === 'ELIMINAR') {
          return tx.timesheetPeriod.delete({ where: { id: current.id, version: current.version }, select: { id: true } })
        }
      }
      if (action === 'ABRIR' || action === 'EDITAR') {
        const dates = periodDates(body.date, body.frequency)
        if (!dates) attendanceError('Revisa el periodo.')
        const start = new Date(dates.start)
        const end = new Date(dates.end)
        const overlap = await tx.timesheetPeriod.findFirst({ where: { companyId, ...(editing && { id: { not: body.id } }), start: { lte: end }, end: { gte: start } } })
        if (overlap) attendanceError('Ya existe un periodo que incluye estas fechas.', 409)
        if (current) {
          if (isoDay(current.start) === dates.start && isoDay(current.end) === dates.end) attendanceError('Selecciona un rango diferente.')
          const change = isoDay(current.start) + ' – ' + isoDay(current.end) + ' → ' + dates.start + ' – ' + dates.end
          return tx.timesheetPeriod.update({
            where: { id: current.id, version: current.version },
            data: { start, end, frequency: body.frequency, fingerprint: null, version: { increment: 1 },
              events: { create: { authorId, action, reason: change } } },
            select: { id: true },
          })
        }
        return tx.timesheetPeriod.create({
          data: { start, end, companyId, frequency: body.frequency, events: { create: { authorId, action, reason: '' } } },
          select: { id: true },
        })
      }
      const period = await tx.timesheetPeriod.findFirst({
        where: { companyId, id: body.id }, include: { events: { select: eventSelect } },
      })
      if (!period || period.version !== body.version) attendanceError('Actualiza el periodo antes de continuar.', 409)
      const closed = period.status === 'CERRADO'
      if (closed && action === 'REABRIR') {
        const pay = await tx.payPeriodEvent.findFirst({ where: { periodId: period.id }, orderBy: { version: 'desc' }, select: { status: true } })
        if (pay?.status === 'CERRADO') attendanceError('Reabre primero el periodo de pago asociado.', 409)
      }
      if (closed !== (action === 'REABRIR')) attendanceError('La acción no corresponde al estado del periodo.', 409)
      let status = 'ABIERTO'
      let fingerprint: string | null = null
      let reviewKey: string | null = null
      let description = reason
      let snapshot
      if (!closed) {
        const report = await calculateTareo(tx, companyId, period)
        if (body.fingerprint !== report.fingerprint) attendanceError('La asistencia cambió. Actualiza el consolidado.', 409)
        if (action === 'REVISAR') {
          const item = report.issues.find(i => i.key === body.key && !i.resolved && i.decision)
          if (!item) attendanceError('Esta incidencia debe resolverse en Asistencia.')
          reviewKey = item.key
          description = [item.name, item.date, item.decision, reason].join(' · ')
        }
        else {
          const checks = closingConditions(report, isoDay(period.end), limaTime(new Date()))
          if (!checks.workers) attendanceError('El periodo no tiene contratos vigentes.')
          if (!checks.ended || checks.unfinished) attendanceError('Podrás validar a partir de ' + checks.earliest + ' (Lima).')
          if (checks.pending) attendanceError('Hay incidencias sin resolver.', 409)
          if (action !== 'VALIDAR' && (period.fingerprint !== report.fingerprint
            || period.status !== (action === 'APROBAR' ? 'VALIDADO' : 'APROBADO'))) {
            attendanceError('Vuelve a validar el periodo antes de continuar.', 409)
          }
          fingerprint = report.fingerprint
          status = action === 'VALIDAR' ? 'VALIDADO' : action === 'APROBAR' ? 'APROBADO' : 'CERRADO'
          if (action === 'CERRAR') snapshot = report
        }
      }
      return tx.timesheetPeriod.update({
        where: { id: period.id, version: period.version },
        data: { status, fingerprint, snapshot, version: { increment: 1 },
          events: { create: { action, authorId, reason: description, reviewKey } } },
        select: { id: true },
      })
    }, { isolationLevel: 'Serializable', timeout: 15000 })
  }
  catch (error) {
    if (error && typeof error === 'object' && 'code' in error && ['P2002', 'P2025', 'P2034'].includes(String(error.code))) {
      attendanceError('El periodo cambió. Actualiza el tareo.', 409)
    }
    throw error
  }
}
