import { laborContext } from '../../../utils/labor'
import { organizationId } from '../../../utils/company'
import { courseError, courseText } from '../../../utils/courses'
import type { SurveyItem } from '#shared/utils/communications'

export default defineEventHandler(async (event) => {
  const { employeeId, companyId } = await laborContext(event)
  if (!employeeId) courseError('Trabajador no disponible.', 403)
  const id = organizationId(event)
  const body = await readBody(event)
  return usePrisma().$transaction(async tx => {
    const now = new Date()
    const post = await tx.publication.findFirst({
      where: { id, companyId, start: { lte: now }, recipients: { some: { employeeId } } },
    })
    if (!post) courseError('Publicación no disponible.', 404)
    if (post.end && post.end <= now) courseError('La encuesta ya cerró.', 409)
    const survey = post.kind === 'survey'
    if (body?.action !== (survey ? 'answer' : 'read')) courseError('Acción inválida.')
    const result = await tx.delivery.updateMany({
      where: { publicationId: id, employeeId, done: false },
      data: { done: true, readAt: post.anonymous ? null : now },
    })
    if (!result.count) courseError('Ya registraste esta acción.', 409)
    if (survey) {
      const items = post.questions as unknown as SurveyItem[]
      if (!Array.isArray(body.answers) || body.answers.length !== items.length) courseError('Completa todas las preguntas.')
      const answers = items.map((q, i) => {
        const answer = courseText(body.answers[i], 2000)
        if (q.type !== 'text' && !q.options.includes(answer)) courseError('Alternativa inválida.')
        return answer
      })
      await tx.surveyResponse.create({ data: { publicationId: id, employeeId: post.anonymous ? null : employeeId, answers } })
    }
    return { ok: true }
  })
})
