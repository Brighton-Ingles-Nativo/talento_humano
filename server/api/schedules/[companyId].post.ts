import { checkPeriod } from '../../utils/period-lock'
import { organizationId, requireCompanySession } from '../../utils/company'
import { loadPlanner } from '../../utils/schedules'
import { activeOn, calendarFor, dayKinds, duration, isoDay, moveDay, overlaps, sameGroup, validDay } from '#shared/utils/schedules'

function reject(message: string, statusCode = 400): never {
  throw createError({ statusCode, message })
}

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  const companyId = organizationId(event, 'companyId')
  const input = await readBody(event)
  if (!input || typeof input !== 'object') reject('Solicitud inválida.')
  const { action, id, start, end, breakMinutes, days, date, ids, branchId, area, scheduleId, shiftId } = input
  const name = typeof input.name === 'string' ? input.name.trim() : ''
  try {
    await usePrisma().$transaction(async (tx) => {
      if (!await tx.company.findFirst({ where: { id: companyId, active: true } })) reject('Empresa no disponible.', 404)
      const data = await loadPlanner(tx, companyId)
      if (action === 'dayOff' || action === 'removeDayOff') {
        const previous = data.daysOff.find(d => d.id === id)
        if ((action === 'removeDayOff' || id !== undefined) && !previous) reject('Fecha no disponible.', 404)
        if (previous) await checkPeriod(tx, companyId, new Date(previous.date), new Date(previous.date))
        if (action === 'removeDayOff') {
          await tx.companyDayOff.delete({ where: { id, companyId } })
        }
        else {
          if (!validDay(date) || !name || name.length > 80 || typeof input.kind !== 'string' || !Object.hasOwn(dayKinds, input.kind)) {
            reject('Revisa la fecha, el tipo y el nombre del día.')
          }
          const fields = { date: new Date(date), name, kind: input.kind }
          await checkPeriod(tx, companyId, fields.date, fields.date)
          if (previous) await tx.companyDayOff.update({ where: { id, companyId }, data: fields })
          else await tx.companyDayOff.create({ data: { companyId, ...fields } })
        }
        // Restoring the usual shift can expose a conflict with an adjacent overnight shift.
        if (previous && (action === 'removeDayOff' || date !== previous.date)) {
          data.daysOff = data.daysOff.filter(d => d.id !== id)
          if (action === 'dayOff') data.daysOff.push({ ...previous, date })
          for (const w of data.workers) {
            if (!activeOn(w, previous.date)) continue
            const at = calendarFor(data, w)
            const restored = at(previous.date)?.shift
            if (overlaps(at(moveDay(previous.date, -1))?.shift, restored) || overlaps(restored, at(moveDay(previous.date, 1))?.shift)) {
              reject('Restaurar el horario provoca un cruce para ' + w.name + ' el ' + previous.date, 409)
            }
          }
        }
        return
      }
      const shift = (key: string) => data.shifts.find(s => s.id === key)
      const schedule = (key: string) => data.schedules.find(s => s.id === key)
      if (action === 'shift' || action === 'schedule') {
        if (!name || name.length > 80) reject('Indica un nombre de hasta 80 caracteres.')
        if (action === 'shift') {
          const clock = (v: unknown) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)
          if (!clock(start) || !clock(end) || !Number.isInteger(breakMinutes) || breakMinutes < 0
            || breakMinutes >= duration(start, end)) reject('Revisa las horas y la duración del refrigerio.')
          const fields = { name, start, end, breakMinutes }
          if (id !== undefined) {
            if (!shift(id)) reject('Turno no disponible.')
            if (data.schedules.some(s => s.days.includes(id)) || data.workers.some(w => w.exceptions.some(e => e.shiftId === id))) {
              reject('El turno ya está en uso. Duplica el turno para conservar el historial.', 409)
            }
            await tx.workShift.update({ where: { id }, data: fields })
          }
          else await tx.workShift.create({ data: { companyId, ...fields } })
        }
        else {
          if (!Array.isArray(days) || !days.length || days.length % 7 || !days.some(Boolean)
            || days.some(key => key !== '' && !shift(key))) reject('Completa las semanas con al menos un turno.')
          if (days.some((key, i) => overlaps(shift(key), shift(days[(i + 1) % days.length])))) {
            reject('Hay un cruce entre un turno nocturno y el siguiente turno.', 409)
          }
          if (id !== undefined) {
            if (!schedule(id)) reject('Horario no disponible.')
            if (data.defaults.some(r => r.scheduleId === id) || data.workers.some(w => w.assignments.some(r => r.scheduleId === id))) {
              reject('El horario ya está asignado. Duplica el horario para conservar el historial.', 409)
            }
            await tx.workSchedule.update({ where: { id }, data: { name, days } })
          }
          else await tx.workSchedule.create({ data: { companyId, name, days } })
        }
        return
      }
      if (action === 'removeShift' && shift(id)) {
        if (data.schedules.some(s => s.days.includes(id))) reject('El turno forma parte de un horario.', 409)
        await tx.workShift.delete({ where: { id } })
        return
      }
      if (action === 'removeSchedule' && schedule(id)) {
        await tx.workSchedule.delete({ where: { id } })
        return
      }
      if (!validDay(date)) reject('Selecciona una fecha válida.')
      const since = new Date(date)
      await checkPeriod(tx, companyId, since, since)
      if (action === 'default' || action === 'assign') {
        if (scheduleId !== null && !schedule(scheduleId)) reject('Horario no disponible.')
      }
      if (action === 'default') {
        if (!data.workers.some(w => sameGroup(w, { branchId, area }))) reject('Sede o área no disponible.')
        await tx.scheduleDefault.upsert({
          where: { branchId_area_since: { branchId, area, since } },
          create: { branchId, area, since, scheduleId }, update: { scheduleId },
        })
      }
      else {
        if (!Array.isArray(ids) || !ids.length) reject('Selecciona al menos un trabajador.')
        const selected = new Set(ids)
        const workers = data.workers.filter(w => selected.has(w.id))
        if (workers.length !== selected.size || workers.some(w => !activeOn(w, date))) reject('Hay contratos no vigentes en la fecha elegida.')
        if (action === 'assign') {
          await tx.scheduleAssignment.deleteMany({ where: { contractId: { in: ids }, since } })
          await tx.scheduleAssignment.createMany({ data: workers.map(w => ({ contractId: w.id, since, scheduleId })) })
        }
        else if (action === 'exception') {
          if (shiftId !== null && shiftId !== 'reset' && !shift(shiftId)) reject('Turno no disponible.')
          await tx.shiftException.deleteMany({ where: { contractId: { in: ids }, date: since } })
          if (shiftId !== 'reset') {
            await tx.shiftException.createMany({ data: workers.map(w => ({ contractId: w.id, date: since, shiftId })) })
          }
        }
        else reject('Operación no disponible.')
      }
      // Internal cycle edges are validated on creation. Check every transition affected by this change.
      const saved = await loadPlanner(tx, companyId)
      const laterClosures = action === 'exception' ? [] : await tx.timesheetPeriod.findMany({
        where: { companyId, status: 'CERRADO', start: { gt: since } }, select: { start: true, end: true },
      })
      const original = new Map(data.workers.map(w => [w.id, w]))
      for (const w of saved.workers) {
        if (action === 'default' ? !sameGroup(w, { branchId, area }) : !ids.includes(w.id)) continue
        const at = calendarFor(saved, w)
        if (laterClosures.length) {
          const before = calendarFor(data, original.get(w.id)!)
          for (const period of laterClosures) {
            const end = isoDay(period.end)
            for (let d = isoDay(period.start); d <= end; d = moveDay(d, 1)) {
              if (JSON.stringify(before(d)) !== JSON.stringify(at(d))) reject('El horario modificaría un tareo cerrado el ' + d, 409)
            }
          }
        }
        const boundaries = new Set([
          date, ...w.assignments.map(r => r.since), ...saved.defaults.filter(r => sameGroup(w, r)).map(r => r.since),
          ...w.exceptions.flatMap(e => [e.date, moveDay(e.date, 1)]),
        ])
        for (const day of boundaries) {
          if (day < date) continue
          if (overlaps(at(moveDay(day, -1))?.shift, at(day)?.shift)) reject('Cruce de turnos para ' + w.name + ' el ' + day, 409)
        }
        if (action === 'exception' && shiftId !== 'reset' && at(date)?.exceeds) reject('El turno termina fuera del contrato.')
      }
    }, { isolationLevel: 'Serializable' })
    return { ok: true }
  }
  catch (error) {
    if (error && typeof error === 'object' && 'code' in error) {
      if (error.code === 'P2002') reject(action === 'dayOff' ? 'La empresa ya tiene un registro para esa fecha.' : 'Ese nombre ya está registrado.', 409)
      if (error.code === 'P2003') reject('El registro está en uso y debe conservarse.', 409)
      if (error.code === 'P2034') reject('La programación cambió. Actualiza e inténtalo nuevamente.', 409)
    }
    throw error
  }
})
