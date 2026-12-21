import { checkPunchDates } from '../../utils/period-lock'
import { attendanceContext, attendanceError } from '../../utils/attendance'
import { loadPlanner } from '../../utils/schedules'
import { activeOn, calendarFor, isoDay, validDay } from '#shared/utils/schedules'
import { clocks, elapsed, measure, type ImportRow } from '#shared/utils/attendance'
import { limaTime } from '#shared/utils/interviews'

export default defineEventHandler(async (event) => {
  const { companyId, authorId } = await attendanceContext(event)
  const body = await readBody(event)
  const manual = body?.action === 'manual'
  const rows: ImportRow[] = body?.rows
  if (!['manual', 'preview', 'import'].includes(body?.action) || !Array.isArray(rows)
    || !rows.length || rows.length > (manual ? 1 : 2000)) attendanceError('Revisa las filas enviadas.')
  const reason = typeof body.reason === 'string' ? body.reason.trim() : ''
  if (manual && (!Number.isInteger(body.version) || body.version < 0 || (body.version > 0 && !reason) || reason.length > 500)) {
    attendanceError('Indica el motivo de la corrección.')
  }
  const dates = new Set<string>()
  for (const row of rows) {
    if (!row || typeof row.dni !== 'string' || typeof row.date !== 'string' || clocks.some(k => typeof row[k] !== 'string')) {
      attendanceError('Fila inválida.')
    }
    if (validDay(row.date)) dates.add(row.date)
  }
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
})
