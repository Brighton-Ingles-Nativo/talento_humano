import type { SaveProgressInput } from '../types/inputs'
import { usePrisma } from '../../../../utils/prisma'
import type { hrContext } from '../../context'
import { hrError, validId as examId } from '../../validation'
import { examConflict } from './academic'

export async function saveProgress(context: Awaited<ReturnType<typeof hrContext>>, body: SaveProgressInput) {
  const { companyId, userId, active } = context
  const courseId = examId(body?.courseId)
  const action = body.action
  if (!['open', 'resume', 'activity', 'complete'].includes(action)) hrError('Acción inválida.')
  try {
    return await usePrisma().$transaction(async (tx) => {
      const enrollment = await tx.courseEnrollment.findFirst({ where: {
        courseId, course: { companyId, status: 'PUBLICADO' }, employee: { companyId, userId, contracts: { some: active } },
      } })
      if (!enrollment) hrError('Curso no disponible para este trabajador.', 403)
      const { employeeId } = enrollment
      const now = new Date()
      // A single clock per worker prevents counting simultaneous tabs twice.
      const [lesson, exam] = await Promise.all([
        tx.lessonProgress.findFirst({ where: { employeeId }, orderBy: { lastAt: 'desc' }, select: { nodeId: true, lastAt: true } }),
        tx.examAttempt.findFirst({ where: { employeeId, lastAt: { not: null } }, orderBy: { lastAt: 'desc' }, select: { id: true, lastAt: true } }),
      ])
      const previous = Math.max(lesson?.lastAt.getTime() ?? 0, exam?.lastAt?.getTime() ?? 0)
      const elapsed = now.getTime() - previous
      const delta = action === 'open' || action === 'resume' || elapsed > 30000 ? 0 : Math.max(0, elapsed)
      if (body.attemptId) {
        const id = examId(body.attemptId)
        if (action === 'complete') hrError('Entrega la evaluación para finalizar.')
        const increment = exam?.id === id && exam.lastAt?.getTime() === previous ? delta : 0
        return tx.examAttempt.update({
          where: { id, employeeId, exam: { courseId }, submittedAt: null, expiresAt: { gt: now } },
          data: { lastAt: now, activeMs: { increment } }, select: { lastAt: true, activeMs: true },
        })
      }
      const nodeId = examId(body.nodeId)
      const node = await tx.courseNode.findFirst({ where: { id: nodeId, courseId, kind: 'LECCION' } })
      if (!node) hrError('Lección no disponible.', 404)
      const where = { nodeId_employeeId: { nodeId, employeeId } }
      const record = await tx.lessonProgress.findUnique({ where })
      if (!record) {
        if (action !== 'open') hrError('Abre la lección antes de continuar.')
        return tx.lessonProgress.create({ data: { employeeId, nodeId, startedAt: now, lastAt: now } })
      }
      const increment = lesson?.nodeId === nodeId && lesson.lastAt.getTime() === previous ? delta : 0
      return tx.lessonProgress.update({ where, data: {
        lastAt: now, activeMs: { increment }, visits: { increment: action === 'open' ? 1 : 0 },
        completedAt: record.completedAt ?? (action === 'complete' ? now : null),
      } })
    }, { isolationLevel: 'Serializable' })
  }
  catch (error) { examConflict(error) }
}
