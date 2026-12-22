import { question } from '../validations/question'
import { usePrisma } from '../../../../utils/prisma'
import type { MultiPartData } from 'h3'
import { hrError, hrText, validId } from '../../validation'
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { recipientScope } from '../policies/communications'
import { uploadsDirectory, validFile } from '../../../../core/storage/uploads'
import { extension } from '#shared/utils/courses'
import { priorities, type NoticeFile } from '#shared/utils/communications'

export async function savePublication(companyId: string, parts: MultiPartData[] | undefined) {
  const field = (key: string) => parts?.find(p => p.name === key && !p.filename)?.data.toString().trim() ?? ''
  const kind = field('kind')
  const survey = kind === 'survey'
  if (!survey && kind !== 'notice') hrError('Tipo inválido.')
  const start = field('start') ? new Date(field('start') + ':00-05:00') : new Date()
  const end = survey ? new Date(field('end') + ':00-05:00') : null
  if (!Number.isFinite(+start) || (end && (!Number.isFinite(+end) || end <= start || end <= new Date()))) hrError('Revisa las fechas de publicación y cierre.')
  const priority = survey ? 'Normal' : field('priority')
  if (!priorities.includes(priority)) hrError('Prioridad inválida.')
  const recipients = [...new Set(field('employees').split(',').map(validId))]
  let items: unknown
  try { items = JSON.parse(field('questions') || '[]') }
  catch { hrError('Preguntas inválidas.') }
  if (!Array.isArray(items) || (survey && (!items.length || items.length > 60))) hrError('Agrega entre 1 y 60 preguntas.')
  const questions = survey ? items.map(question) : []
  const activityId = survey && field('activity') ? validId(field('activity')) : null
  const db = usePrisma()
  if (activityId && !await db.wellnessActivity.findFirst({ where: { id: activityId, companyId } })) hrError('Actividad no disponible.')
  const title = hrText(field('title'), 160)
  const content = hrText(field('content'), 10000, survey)
  const attachments = parts?.filter(p => p.name === 'files' && p.filename) ?? []
  if ((survey && attachments.length) || attachments.length > 5) hrError('Se permiten hasta cinco adjuntos por comunicado.')
  const id = randomUUID()
  const folder = join(uploadsDirectory, 'company', companyId, 'comunicados', id)
  const files: NoticeFile[] = []
  try {
    for (const file of attachments) {
      const name = hrText(file.filename, 200)
      const ext = extension(name)
      if (file.data.length > 10485760 || !validFile(ext, file.data)) hrError('Adjunta PDF, JPG, PNG o WebP de hasta 10 MB.')
      const fileId = randomUUID()
      await mkdir(folder, { recursive: true })
      await writeFile(join(folder, fileId), file.data, { flag: 'wx' })
      files.push({ id: fileId, name })
    }
    await db.$transaction(async tx => {
      const count = await tx.employee.count({ where: { companyId, id: { in: recipients }, contracts: { some: recipientScope(companyId) } } })
      if (!count || count !== recipients.length) hrError('Revisa los destinatarios y sus contratos.')
      await tx.publication.create({ data: {
        id, companyId, title, kind, start, end, content, priority, activityId, questions, files,
        anonymous: survey && field('anonymous') === 'true',
        recipients: { create: recipients.map(employeeId => ({ employeeId })) },
      } })
    })
    return { id }
  }
  catch (error) {
    await Promise.allSettled(files.map(f => unlink(join(folder, f.id))))
    throw error
  }
}
