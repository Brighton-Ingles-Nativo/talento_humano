import { cents } from '../validations/amount'
import { usePrisma } from '../../../../utils/prisma'
import type { MultiPartData } from 'h3'
import { hrError, hrText, validId } from '../../validation'
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile, unlink } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { uploadsDirectory, validFile } from '../../../../core/storage/uploads'
import { validDay } from '#shared/utils/schedules'
import { limaTime } from '#shared/utils/interviews'
import { extension } from '#shared/utils/courses'
import { wellnessStates } from '#shared/utils/wellness'

export async function saveActivity(companyId: string, parts: MultiPartData[] | undefined) {
  const field = (name: string) => parts?.find(p => p.name === name && !p.filename)?.data.toString().trim() ?? ''
  const action = field('action')
  const id = field('id') ? validId(field('id')) : randomUUID()
  const version = Number(field('version'))
  let saved = ''
  let removed = ''
  try {
    await usePrisma().$transaction(async (tx) => {
      const current = await tx.wellnessActivity.findFirst({ where: { id, companyId } })
      if (field('id') && current?.version !== version) hrError('Actualiza la actividad antes de continuar.', 409)
      if (action === 'delete' && current) {
        if (await tx.wellnessEntry.count({ where: { activityId: id } })) hrError('La actividad aún tiene gastos o evidencias.')
        await tx.wellnessActivity.delete({ where: { id, companyId, version } })
        return
      }
      if (action === 'activity') {
        const employeeId = validId(field('employeeId'))
        const today = new Date(limaTime(new Date()).slice(0, 10))
        if (current?.employeeId !== employeeId && !await tx.employee.findFirst({
          where: { id: employeeId, companyId, contracts: { some: { branch: { companyId }, startDate: { lte: today }, OR: [{ endDate: null }, { endDate: { gte: today } }] } } },
        })) hrError('Selecciona un responsable con contrato vigente.')
        if (!validDay(field('date')) || !wellnessStates.includes(field('status'))) hrError('Revisa la fecha y el estado.')
        const data = {
          employeeId, title: hrText(field('title'), 160), description: hrText(field('description'), 3000, true),
          location: hrText(field('location'), 200), date: new Date(field('date')), status: field('status'), budget: cents(field('amount')),
        }
        if (current) await tx.wellnessActivity.update({ where: { id, companyId, version }, data: { ...data, version: { increment: 1 } } })
        else await tx.wellnessActivity.create({ data: { ...data, id, companyId } })
        return
      }
      if (!current || !['expense', 'evidence', 'remove'].includes(action)) hrError('Acción inválida.')
      const entryId = field('entry') ? validId(field('entry')) : randomUUID()
      const entry = await tx.wellnessEntry.findFirst({ where: { id: entryId, activityId: id } })
      if (field('entry') && !entry) hrError('Registro no disponible.', 404)
      await tx.wellnessActivity.update({ where: { id, companyId, version }, data: { version: { increment: 1 } } })
      if (action === 'remove') {
        if (!entry) hrError('Selecciona un registro.')
        await tx.wellnessEntry.delete({ where: { id: entry.id } })
        removed = entry.path ?? ''
        return
      }
      const amount = action === 'expense' ? cents(field('amount')) : null
      if (entry && (entry.amount === null) !== (amount === null)) hrError('Tipo de registro inválido.')
      if (amount === 0 || !validDay(field('date'))) hrError('Revisa la fecha y el monto del gasto.')
      const file = parts?.find(p => p.name === 'file')
      let path = entry?.path
      let filename = entry?.filename
      if (file?.filename) {
        const ext = extension(file.filename)
        if (file.data.length > 10485760 || !validFile(ext, file.data)) hrError('Adjunta un PDF, JPG, PNG o WebP de hasta 10 MB.')
        filename = file.filename
        removed = path ?? ''
        path = 'company/' + companyId + '/bienestar/' + id + '/' + randomUUID() + '.' + ext
        const target = join(uploadsDirectory, path)
        await mkdir(dirname(target), { recursive: true })
        await writeFile(target, file.data, { flag: 'wx' })
        saved = target
      }
      if (!path && amount === null) hrError('Adjunta la evidencia.')
      const data = { amount, title: hrText(field('title'), 160), date: new Date(field('date')), path, filename }
      if (entry) await tx.wellnessEntry.update({ where: { id: entry.id }, data })
      else await tx.wellnessEntry.create({ data: { ...data, id: entryId, activityId: id } })
    }, { isolationLevel: 'Serializable' })
  }
  catch (error) {
    if (saved) await unlink(saved).catch(() => {})
    if (error && typeof error === 'object' && 'code' in error && ['P2025', 'P2034'].includes(String(error.code))) hrError('La actividad cambió. Actualiza la página.', 409)
    throw error
  }
  if (removed) await unlink(join(uploadsDirectory, removed)).catch(error => console.error('Error al retirar archivo', error))
  return { id }
}
