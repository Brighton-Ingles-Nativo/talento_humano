import { canScheduleInterview, interviewLabel, interviewModes, interviewResults, parseInterview, type InterviewResult } from '#shared/utils/interviews'
import { applicationScope } from '../../../../utils/applications'
import { openingContext } from '../../../../utils/openings'
import { organizationId } from '../../../../utils/company'

function conflict(): never {
  throw createError({ statusCode: 409, message: 'La entrevista o la postulación cambió. Actualiza la ficha.' })
}

export default defineEventHandler(async (event) => {
  const { companyId, userId } = await openingContext(event)
  const applicationId = organizationId(event)
  const body = await readBody(event)
  const action = body?.action
  if (!['schedule', 'reschedule', 'cancel', 'result'].includes(action)) throw createError({ statusCode: 400 })
  const creating = action === 'schedule'
  if (!creating && (typeof body.id !== 'string' || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(body.id)
    || !Number.isSafeInteger(body.version))) throw createError({ statusCode: 400 })
  try {
    return await usePrisma().$transaction(async (tx) => {
      const application = await tx.application.findFirst({
        where: { id: applicationId, ...applicationScope(companyId) }, select: { status: true },
      })
      if (!application) throw createError({ statusCode: 404, message: 'Postulación no disponible.' })
      const current = creating ? null : await tx.interview.findFirst({
        where: { id: body.id, applicationId, version: body.version, status: 'PROGRAMADA' },
        select: { id: true, scheduledAt: true, interviewer: { select: { name: true } } },
      })
      if (!creating && !current) conflict()
      let status = application.status
      let note: string
      let id: string
      if (creating || action === 'reschedule') {
        if (!canScheduleInterview(status)) conflict()
        const data = parseInterview(body)
        if (!data) throw createError({ statusCode: 400, message: 'Revisa la fecha, hora, responsable y los datos de la modalidad.' })
        const interviewer = await tx.user.findFirst({ where: { id: data.interviewerId, active: true }, select: { name: true } })
        if (!interviewer) throw createError({ statusCode: 400, message: 'Selecciona un entrevistador activo.' })
        if (current) {
          const changed = await tx.interview.updateMany({
            where: { id: current.id, status: 'PROGRAMADA', version: body.version },
            data: { ...data, version: { increment: 1 } },
          })
          if (!changed.count) conflict()
          id = current.id
        }
        else {
          id = (await tx.interview.create({ data: { ...data, applicationId }, select: { id: true } })).id
        }
        const updated = await tx.application.updateMany({
          where: { id: applicationId, status }, data: { status: 'ENTREVISTA' },
        })
        if (!updated.count) conflict()
        status = 'ENTREVISTA'
        const prefix = current ? 'Entrevista reprogramada del ' + interviewLabel(current.scheduledAt) + ' al ' : 'Entrevista programada para el '
        note = prefix + interviewLabel(data.scheduledAt) + ' · ' + interviewer.name + ' · ' + interviewModes[data.mode]
      }
      else {
        if (!current) conflict()
        const cancelled = action === 'cancel'
        const feedback = typeof body.feedback === 'string' ? body.feedback.trim() : ''
        if (feedback.length > 1000 || (!cancelled && (typeof body.result !== 'string' || !Object.hasOwn(interviewResults, body.result)))) {
          throw createError({ statusCode: 400, message: 'Revisa el resultado y las observaciones.' })
        }
        const result: InterviewResult | null = cancelled ? null : body.result
        id = current.id
        const changed = await tx.interview.updateMany({
          where: { id, status: 'PROGRAMADA', version: body.version },
          data: { status: cancelled ? 'CANCELADA' : 'REALIZADA', result, feedback, version: { increment: 1 } },
        })
        if (!changed.count) conflict()
        note = 'Entrevista del ' + interviewLabel(current.scheduledAt) + ' · ' + current.interviewer.name
          + ' · ' + (result ? interviewResults[result] : 'Cancelada') + (feedback ? '\n' + feedback : '')
      }
      await tx.applicationEvent.create({ data: { applicationId, authorId: userId, status, note } })
      return { id, status }
    }, { isolationLevel: 'Serializable' })
  }
  catch (error) {
    if (error && typeof error === 'object' && 'code' in error) {
      if (error.code === 'P2002') throw createError({ statusCode: 409, message: 'El entrevistador o la postulación ya tienen una cita a esa hora.' })
      if (error.code === 'P2034') conflict()
    }
    throw error
  }
})
