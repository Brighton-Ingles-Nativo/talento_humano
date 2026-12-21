import { randomUUID } from 'node:crypto'
import { mkdir, writeFile, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { wellnessContext } from '../../../utils/wellness'
import { recipientScope } from '../../../utils/communications'
import { courseError, courseText } from '../../../utils/courses'
import { examId as validId } from '../../../utils/academic'
import { uploadsDirectory, validFile } from '../../../utils/uploads'
import { extension } from '#shared/utils/courses'
import { priorities, satisfaction, type SurveyItem, type NoticeFile } from '#shared/utils/communications'

function question(input: SurveyItem): SurveyItem {
  const prompt = courseText(input?.prompt, 500)
  const type = input.type
  if (type === 'scale') return { prompt, type, options: satisfaction }
  if (type === 'text') return { prompt, type, options: [] }
  if (type !== 'choice' || !Array.isArray(input.options)) courseError('Tipo de pregunta inválido.')
  const options = input.options.map(o => courseText(o, 200))
  if (options.length < 2 || options.length > 20 || new Set(options).size !== options.length) courseError('Ingresa entre 2 y 20 alternativas distintas.')
  return { prompt, type, options }
}

export default defineEventHandler(async (event) => {
  const companyId = await wellnessContext(event)
  const parts = await readMultipartFormData(event)
  const field = (key: string) => parts?.find(p => p.name === key && !p.filename)?.data.toString().trim() ?? ''
  const kind = field('kind')
  const survey = kind === 'survey'
  if (!survey && kind !== 'notice') courseError('Tipo inválido.')
  const start = field('start') ? new Date(field('start') + ':00-05:00') : new Date()
  const end = survey ? new Date(field('end') + ':00-05:00') : null
  if (!Number.isFinite(+start) || (end && (!Number.isFinite(+end) || end <= start || end <= new Date()))) courseError('Revisa las fechas de publicación y cierre.')
  const priority = survey ? 'Normal' : field('priority')
  if (!priorities.includes(priority)) courseError('Prioridad inválida.')
  const recipients = [...new Set(field('employees').split(',').map(validId))]
  let items: unknown
  try { items = JSON.parse(field('questions') || '[]') }
  catch { courseError('Preguntas inválidas.') }
  if (!Array.isArray(items) || (survey && (!items.length || items.length > 60))) courseError('Agrega entre 1 y 60 preguntas.')
  const questions = survey ? items.map(question) : []
  const activityId = survey && field('activity') ? validId(field('activity')) : null
  const db = usePrisma()
  if (activityId && !await db.wellnessActivity.findFirst({ where: { id: activityId, companyId } })) courseError('Actividad no disponible.')
  const title = courseText(field('title'), 160)
  const content = courseText(field('content'), 10000, survey)
  const attachments = parts?.filter(p => p.name === 'files' && p.filename) ?? []
  if ((survey && attachments.length) || attachments.length > 5) courseError('Se permiten hasta cinco adjuntos por comunicado.')
  const id = randomUUID()
  const folder = join(uploadsDirectory, 'company', companyId, 'comunicados', id)
  const files: NoticeFile[] = []
  try {
    for (const file of attachments) {
      const name = courseText(file.filename, 200)
      const ext = extension(name)
      if (file.data.length > 10485760 || !validFile(ext, file.data)) courseError('Adjunta PDF, JPG, PNG o WebP de hasta 10 MB.')
      const fileId = randomUUID()
      await mkdir(folder, { recursive: true })
      await writeFile(join(folder, fileId), file.data, { flag: 'wx' })
      files.push({ id: fileId, name })
    }
    await db.$transaction(async tx => {
      const count = await tx.employee.count({ where: { companyId, id: { in: recipients }, contracts: { some: recipientScope(companyId) } } })
      if (!count || count !== recipients.length) courseError('Revisa los destinatarios y sus contratos.')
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
})
