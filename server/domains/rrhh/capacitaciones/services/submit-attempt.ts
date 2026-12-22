import { usePrisma } from '../../../../utils/prisma'
import type { hrContext } from '../../context'
import { hrError, hrText, validId as examId } from '../../validation'
import { examConflict } from './academic'
import { examItems } from '../repositories/exam-items'
import { gradeExam } from '#shared/utils/exams'

export async function submitAttempt(context: Awaited<ReturnType<typeof hrContext>>, b: Record<string, unknown>) {
  const { companyId, userId, active } = context
  const examIdValue = examId(b?.examId)
  try {
    return await usePrisma().$transaction(async (tx) => {
      const enrollment = await tx.courseEnrollment.findFirst({
        where: { employee: { companyId, userId, contracts: { some: active } }, course: { companyId, status: 'PUBLICADO', exams: { some: { id: examIdValue } } } },
      })
      if (!enrollment) hrError('No tienes este curso asignado.', 403)
      const employeeId = enrollment.employeeId
      const exam = await tx.academicExam.findUniqueOrThrow({
        where: { id: examIdValue }, include: { items: examItems, attempts: { where: { employeeId }, orderBy: { number: 'desc' } } },
      })
      const last = exam.attempts[0]
      const now = new Date()
      const open = last && !last.submittedAt && last.expiresAt > now
      if (b.action === 'start') {
        if (!open && !exam.enabled) hrError('Evaluación inactiva.')
        if (last?.submittedAt && last.score === null) hrError('Hay una calificación pendiente.')
        if (!open && exam.attempts.length >= exam.tries + exam.attempts.filter(a => a.retake).length) hrError('No quedan intentos.')
        const attempt = open ? last : await tx.examAttempt.create({ data: {
          examId: exam.id, employeeId, number: exam.attempts.length + 1, startedAt: now,
          expiresAt: new Date(now.getTime() + exam.minutes * 60000),
        } })
        return {
          attemptId: attempt.id, expiresAt: attempt.expiresAt,
          questions: exam.items.map(({ weight, question }) => ({ weight, prompt: question.prompt, options: question.options })),
        }
      }
      if (b.action !== 'submit' || !open || last.id !== b.attemptId) hrError('Intento vencido o no disponible.', 409)
      const submitted = b.answers
      if (!Array.isArray(submitted) || submitted.length !== exam.items.length) hrError('Revisa las respuestas.')
      const answers = exam.items.map(({ question }, i) => {
        const answer = hrText(submitted[i], 5000, true)
        if (answer && question.options.length && !question.options.some((_, n) => String(n) === answer)) hrError('Alternativa inválida.')
        return answer
      })
      return tx.examAttempt.update({
        where: { id: last.id, submittedAt: null }, data: { submittedAt: now, answers, ...gradeExam(exam.items, answers) },
        select: { id: true, score: true, submittedAt: true },
      })
    }, { isolationLevel: 'Serializable' })
  }
  catch (error) { examConflict(error) }
}
