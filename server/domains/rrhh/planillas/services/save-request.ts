import { usePrisma } from '../../../../utils/prisma'
import type { MultiPartData } from 'h3'
import { checkPeriod } from '../policies/period-lock'
import { randomUUID } from 'node:crypto'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { attendanceError } from '../validations/attendance'
import { attendanceDay } from './attendance'
import { uploadsDirectory } from '../../../../core/storage/uploads'
import { requestKinds } from '#shared/utils/attendance'
import { isoDay, validDay } from '#shared/utils/schedules'

export async function saveRequest(companyId: string, authorId: string, parts: MultiPartData[] | undefined) {
  const field = (name: string) => parts?.find(p => p.name === name)?.data.toString().trim() ?? ''
  const action = field('action')
  const file = parts?.find(p => p.name === 'file')
  const id = randomUUID()
  let saved = ''
  try {
    return await usePrisma().$transaction(async (tx) => {
      const scope = { employee: { companyId }, branch: { companyId } }
      if (action === 'APROBADA' || action === 'RECHAZADA') {
        const record = await tx.attendanceRequest.findFirst({ where: { id: field('id'), contract: scope, status: 'PENDIENTE' } })
        if (!record) attendanceError('Solicitud no disponible.', 409)
        if (record.kind === 'VACACIONES') attendanceError('Gestiona las vacaciones desde el expediente laboral.')
        await checkPeriod(tx, companyId, record.start, record.end)
        if (action === 'APROBADA' && ['EXTRA', 'JUSTIFICACION'].includes(record.kind)) {
          const rows = await attendanceDay(tx, companyId, isoDay(record.start))
          if (!rows.find(r => r.id === record.contractId)?.records.some(r => r.id === record.id && !r.outdated)) {
            attendanceError('La jornada cambió. Revisa las marcaciones.', 409)
          }
        }
        return tx.attendanceRequest.update({ where: { id: record.id, status: 'PENDIENTE' },
          data: { status: action, reviewerId: authorId, reviewedAt: new Date() }, select: { id: true } })
      }
      const kind = field('kind')
      if (kind === 'VACACIONES') attendanceError('Gestiona las vacaciones desde el expediente laboral.')
      const contractId = field('contractId')
      const reason = field('reason')
      const start = field('start')
      const leave = kind === 'PERMISO' || kind === 'MEDICO'
      const end = leave ? field('end') : start
      if (action !== 'create' || !Object.hasOwn(requestKinds, kind) || !validDay(start) || !validDay(end)
        || end < start || !reason || reason.length > 500) attendanceError('Revisa las fechas y el motivo.')
      const row = (await attendanceDay(tx, companyId, start)).find(r => r.id === contractId)
      if (!row) attendanceError('Contrato no disponible.')
      await checkPeriod(tx, companyId, new Date(start), new Date(end))
      const contract = await tx.employmentContract.findFirstOrThrow({ where: { ...scope, id: row.id } })
      if (contract.endDate && end > isoDay(contract.endDate)) attendanceError('La solicitud supera el fin del contrato.')
      const minutes = kind === 'EXTRA' ? row.metrics.extra : 0
      if (kind === 'EXTRA' && !minutes) attendanceError('No hay horas extras en esta jornada.')
      if (kind === 'JUSTIFICACION' && !row.issues.length) attendanceError('No hay incidencias que justificar.')
      if (leave) {
        const overlap = await tx.attendanceRequest.findFirst({ where: {
          contractId, kind: { in: ['PERMISO', 'MEDICO', 'VACACIONES'] }, status: { not: 'RECHAZADA' },
          start: { lte: new Date(end) }, end: { gte: new Date(start) },
        } })
        if (overlap) attendanceError('Ya hay una solicitud para ese periodo.', 409)
      }
      else if (row.records.some(r => r.kind === kind && !r.outdated && r.status !== 'RECHAZADA')) attendanceError('Ya existe una solicitud vigente.', 409)
      const path = file ? 'company/' + companyId + '/personal/' + contract.employeeId + '/asistencia/' + id + '.pdf' : null
      if (file && path) {
        if (file.data.length > 5242880 || file.data.subarray(0, 5).toString() !== '%PDF-') attendanceError('Adjunta un PDF de hasta 5 MB.')
        const dest = join(uploadsDirectory, path)
        await mkdir(dirname(dest), { recursive: true })
        await writeFile(dest, file.data, { flag: 'wx' })
        saved = dest
      }
      return tx.attendanceRequest.create({ data: {
        id, authorId, contractId, kind, reason, path, start: new Date(start), end: new Date(end), minutes, version: row.version,
      }, select: { id: true } })
    }, { isolationLevel: 'Serializable' })
  }
  catch (error) {
    if (saved) await unlink(saved).catch(() => {})
    if (error && typeof error === 'object' && 'code' in error && ['P2034', 'P2025'].includes(String(error.code))) attendanceError('Actualiza las solicitudes.', 409)
    throw error
  }
}
