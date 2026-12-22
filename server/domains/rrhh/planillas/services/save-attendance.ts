import type { SaveAttendanceInput } from '../types/inputs'
import { usePrisma } from '../../../../utils/prisma'
import { checkPunchDates } from '../policies/period-lock'
import { attendanceError, validateAttendance } from '../validations/attendance'
import { loadPlanner } from './schedules'
import { activeOn, calendarFor, isoDay, validDay } from '#shared/utils/schedules'
import { elapsed, measure } from '#shared/utils/attendance'
import { limaTime } from '#shared/utils/interviews'

export async function saveAttendance(companyId: string, authorId: string, body: SaveAttendanceInput) {
  const { manual, rows, reason, dates } = validateAttendance(body)
  try {
    return await usePrisma().$transaction(async (tx) => {
      const planner = await loadPlanner(tx, companyId)
      await checkPunchDates(tx, companyId, dates)
      const contracts = await tx.employmentContract.findMany({
        where: { employee: { companyId, dni: { in: [...new Set(rows.map(r => r.dni))] } }, branch: { companyId } },
        select: { id: true, employee: { select: { dni: true } }, punches: {
          where: { date: { in: [...dates].map(d => new Date(d)) } }, select: { date: true, version: true },
        } },
      })
      const workers = new Map(planner.workers.map(w => [w.id, w]))
      const seen = new Set<string>()
      const now = limaTime(new Date())
      const checked = rows.map((r, index) => {
        const key = r.dni + '/' + r.date
        const { arrival, breakStart, breakEnd, departure } = r
        const marks = { arrival, breakStart, breakEnd, departure }
        const matches = contracts.filter(c => c.employee.dni === r.dni && workers.has(c.id) && activeOn(workers.get(c.id)!, r.date))
        const contract = matches[0]
        const w = contract && workers.get(contract.id)
        const current = contract?.punches.reduce((v, p) => isoDay(p.date) === r.date ? Math.max(v, p.version) : v, 0) ?? 0
        let error: string
        if (!/^\d{8}$/.test(r.dni)) error = 'DNI inválido'
        else if (!validDay(r.date)) error = 'Fecha inválida'
        else if (!w || matches.length !== 1 || (manual && body.contractId !== w.id)) error = 'Sin contrato vigente único en la empresa'
        else if (seen.has(key)) error = 'Jornada repetida en Excel'
        else if (manual ? current !== body.version : current > 0) error = 'Jornada registrada o modificada. Actualiza y corrige manualmente.'
        else {
          const plan = calendarFor(planner, w)(r.date)
          const result = measure(marks, plan?.shift, elapsed(r.date, now))
          error = result.error || (!result.has && !current ? 'Sin marcaciones' : '')
        }
        seen.add(key)
        return {
          line: r.line ?? index + 1, name: w?.name ?? '', error,
          record: { ...marks, authorId, date: new Date(r.date), contractId: w?.id ?? '', version: current + 1,
            source: manual ? 'Manual' : 'Excel', reason: manual ? reason : '' },
        }
      })
      const invalid = checked.find(r => r.error)
      if (body.action !== 'preview') {
        if (invalid) attendanceError(invalid.error)
        await tx.attendanceEntry.createMany({ data: checked.map(r => r.record) })
      }
      return checked.map(({ line, name, error }) => ({ line, name, error }))
    }, { isolationLevel: 'Serializable' })
  }
  catch (error) {
    if (error && typeof error === 'object' && 'code' in error && ['P2002', 'P2034'].includes(String(error.code))) {
      attendanceError('Las marcaciones cambiaron. Actualiza antes de continuar.', 409)
    }
    throw error
  }
}
