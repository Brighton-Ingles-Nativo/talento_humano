import { usePrisma } from '../../../../utils/prisma'
import type { MultiPartData } from 'h3'
import { hrError, hrText, validId as examId } from '../../validation'
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, writeFile, unlink } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { LaborContext } from '../types/context'
import { vacationDays } from '../policies/labor'
import { checkPeriod } from '../../planillas/policies/period-lock'
import { uploadsDirectory } from '../../../../core/storage/uploads'
import { validDay } from '#shared/utils/schedules'
import { includesPayment, lastPayment } from '../../planillas/policies/payslips'

export async function saveLaborRecord(context: LaborContext, parts: MultiPartData[] | undefined) {
  const { user, manager, companyId, employeeId } = context
  const field = (key: string) => parts?.find(p => p.name === key && !p.filename)?.data.toString().trim() ?? ''
  const action = field('action')
  const contractId = examId(field('contract'))
  const employeeAction = ['request', 'sign'].includes(action)
  if (!employeeAction && !manager) hrError('Se requiere acceso de RRHH.', 403)
  let written = ''
  try {
    return await usePrisma().$transaction(async (tx) => {
      const contract = await tx.employmentContract.findFirst({ where: { id: contractId, employee: { companyId }, branch: { companyId } } })
      if (!contract || (employeeAction && contract.employeeId !== employeeId)) hrError('Contrato no disponible.', 403)
      if (['request', 'schedule', 'credit', 'approve', 'reject'].includes(action)) {
        const approved = await tx.attendanceRequest.findMany({ where: { contractId, kind: 'VACACIONES', status: 'APROBADA' } })
        const used = approved.reduce((s, r) => s + vacationDays(r.start, r.end), 0)
        if (action === 'credit') {
          const credit = Number(field('credit'))
          if (!field('credit') || !Number.isInteger(credit) || credit < used || credit < 0 || credit > 10000) hrError('El crédito debe cubrir los días ya aprobados.')
          await tx.employmentContract.update({ where: { id: contractId }, data: { vacationCredit: credit } })
          return
        }
        if (action === 'approve' || action === 'reject') {
          const request = await tx.attendanceRequest.findFirst({ where: { id: examId(field('id')), contractId, kind: 'VACACIONES', status: 'PENDIENTE' } })
          if (!request) hrError('Solicitud no disponible.', 409)
          if (action === 'approve') {
            await checkPeriod(tx, companyId, request.start, request.end)
            if (vacationDays(request.start, request.end) > contract.vacationCredit - used) hrError('Saldo vacacional insuficiente.')
          }
          await tx.attendanceRequest.update({ where: { id: request.id, status: 'PENDIENTE' }, data: { status: action === 'approve' ? 'APROBADA' : 'RECHAZADA', reviewedAt: new Date(), reviewerId: user.id } })
          return
        }
        const start = new Date(field('start'))
        const end = new Date(field('end'))
        if (!validDay(field('start')) || !validDay(field('end')) || end < start || start < contract.startDate || (contract.endDate && end > contract.endDate)) hrError('Revisa las fechas y la vigencia del contrato.')
        if (vacationDays(start, end) > contract.vacationCredit - used) hrError('Saldo vacacional insuficiente.')
        await checkPeriod(tx, companyId, start, end)
        if (await tx.attendanceRequest.count({ where: { contractId, kind: { in: ['VACACIONES', 'MEDICO', 'PERMISO'] }, status: { not: 'RECHAZADA' }, start: { lte: end }, end: { gte: start } } })) hrError('El periodo se cruza con otra solicitud.', 409)
        await tx.attendanceRequest.create({ data: { contractId, authorId: user.id, kind: 'VACACIONES', start, end, reason: hrText(field('reason'), 500, true) || 'Vacaciones' } })
        return
      }
      if (!['sign', 'contract', 'payslip'].includes(action)) hrError('Acción inválida.')
      const file = parts?.find(p => p.name === 'file')?.data
      if (!file || file.length > 10 * 1024 * 1024 || file.subarray(0, 5).toString() !== '%PDF-') hrError('Adjunta un PDF de hasta 10 MB.')
      const digest = createHash('sha256').update(file).digest('hex')
      const id = randomUUID()
      const folder = action === 'payslip' ? 'boletas' : 'contratos'
      const path = 'company/' + companyId + '/personal/' + contract.employeeId + '/' + folder + '/' + id + '.pdf'
      if (action === 'sign') {
        const doc = await tx.laborDocument.findFirst({ where: { id: examId(field('id')), contractId, kind: 'CONTRATO', signedAt: null } })
        if (!doc || field('confirm') !== 'si') hrError('Confirma que el documento adjunto es la copia firmada.')
        await tx.laborDocument.update({ where: { id: doc.id, signedAt: null }, data: { signedPath: path, signedDigest: digest, signedAt: new Date(), signedBy: user.id } })
      }
      else {
        const periodId = action === 'payslip' ? examId(field('period')) : null
        if (periodId) {
          const p = await tx.timesheetPeriod.findFirst({ where: { id: periodId, companyId, status: 'CERRADO' }, select: { payEvents: lastPayment } })
          if (!p || !includesPayment(p, contractId)) hrError('Cierra el periodo de pago con los importes confirmados para este trabajador.', 409)
        }
        await tx.laborDocument.create({ data: { id, contractId, periodId, title: hrText(field('title'), 180), kind: periodId ? 'BOLETA' : 'CONTRATO', path, digest } })
      }
      const absolute = join(uploadsDirectory, path)
      await mkdir(dirname(absolute), { recursive: true })
      await writeFile(absolute, file, { flag: 'wx' })
      written = absolute
    }, { isolationLevel: 'Serializable' })
  }
  catch (error) {
    if (written) await unlink(written).catch(() => {})
    if (error && typeof error === 'object' && 'code' in error && ['P2025', 'P2034', 'P2002'].includes(String(error.code))) hrError('El registro ya existe o cambió. Actualiza y vuelve a intentarlo.', 409)
    throw error
  }
}
