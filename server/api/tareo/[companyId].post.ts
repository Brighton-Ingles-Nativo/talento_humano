import { attendanceContext, attendanceError } from '../../utils/attendance'
import { calculateTareo, eventSelect } from '../../utils/tareo'
import { periodDates } from '#shared/utils/tareo'
import { limaTime } from '#shared/utils/interviews'
import { isoDay } from '#shared/utils/schedules'

export default defineEventHandler(async (event) => {
  const { companyId, authorId } = await attendanceContext(event)
  const body = await readBody(event)
  const action = body?.action
  const reason = typeof body?.reason === 'string' ? body.reason.trim() : ''
  if (!['ABRIR', 'VALIDAR', 'APROBAR', 'CERRAR', 'REABRIR', 'REVISAR'].includes(action)) attendanceError('Acción inválida.')
  if (['REABRIR', 'REVISAR'].includes(action) && (!reason || reason.length > 500)) attendanceError('Indica el motivo de la decisión.')
  try {
    return await usePrisma().$transaction(async (tx) => {
      if (action === 'ABRIR') {
        const dates = periodDates(body.date, body.frequency)
        if (!dates) attendanceError('Revisa el periodo.')
        const start = new Date(dates.start)
        const end = new Date(dates.end)
        const overlap = await tx.timesheetPeriod.findFirst({ where: { companyId, start: { lte: end }, end: { gte: start } } })
        if (overlap) attendanceError('Ya existe un periodo que incluye estas fechas.', 409)
        return tx.timesheetPeriod.create({
          data: { start, end, companyId, frequency: body.frequency, events: { create: { authorId, action, reason: '' } } },
          select: { id: true },
        })
      }
      if (typeof body.id !== 'string' || !/^[\da-f-]{36}$/i.test(body.id)) attendanceError('Periodo inválido.')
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
          if (!report.rows.length) attendanceError('El periodo no tiene contratos vigentes.')
          if (isoDay(period.end) >= limaTime(new Date()).slice(0, 10)) attendanceError('Espera hasta que termine el periodo.')
          if (report.unfinished) attendanceError('Aún hay turnos sin finalizar.')
          if (report.issues.some(i => !i.resolved)) attendanceError('Hay incidencias sin resolver.', 409)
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
})
