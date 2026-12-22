import { clocks } from '#shared/utils/attendance'
import { validDay } from '#shared/utils/schedules'
import type { SaveAttendanceInput } from '../types/inputs'

export function attendanceError(message: string, statusCode = 400): never {
  throw createError({ message, statusCode })
}

export function validateAttendance(body: SaveAttendanceInput) {
  const manual = body?.action === 'manual'
  const rows = body?.rows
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
  return { manual, rows, reason, dates }
}
