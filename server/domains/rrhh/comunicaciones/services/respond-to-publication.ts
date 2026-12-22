import { usePrisma } from '../../../../utils/prisma'
import { hrError, hrText } from '../../validation'
import type { SurveyItem } from '#shared/utils/communications'

export async function respondToPublication(employeeId: string, companyId: string, id: string, body: Record<string, unknown>) {
  return usePrisma().$transaction(async tx => {
    const now = new Date()
    const post = await tx.publication.findFirst({
      where: { id, companyId, start: { lte: now }, recipients: { some: { employeeId } } },
    })
    if (!post) hrError('Publicación no disponible.', 404)
    if (post.end && post.end <= now) hrError('La encuesta ya cerró.', 409)
    const survey = post.kind === 'survey'
    if (body?.action !== (survey ? 'answer' : 'read')) hrError('Acción inválida.')
    const result = await tx.delivery.updateMany({
      where: { publicationId: id, employeeId, done: false },
      data: { done: true, readAt: post.anonymous ? null : now },
    })
    if (!result.count) hrError('Ya registraste esta acción.', 409)
    if (survey) {
      const items = post.questions as unknown as SurveyItem[]
      const submitted = body.answers
      if (!Array.isArray(submitted) || submitted.length !== items.length) hrError('Completa todas las preguntas.')
      const answers = items.map((q, i) => {
        const answer = hrText(submitted[i], 2000)
        if (q.type !== 'text' && !q.options.includes(answer)) hrError('Alternativa inválida.')
        return answer
      })
      await tx.surveyResponse.create({ data: { publicationId: id, employeeId: post.anonymous ? null : employeeId, answers } })
    }
    return { ok: true }
  })
}
