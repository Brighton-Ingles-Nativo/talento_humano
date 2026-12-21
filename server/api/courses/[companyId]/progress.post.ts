import { courseContext, courseError } from '../../../utils/courses'
import { examConflict, examId } from '../../../utils/academic'

export default defineEventHandler(async (event) => {
  const { companyId, userId, active } = await courseContext(event)
  const body = await readBody(event)
  const courseId = examId(body?.courseId)
  const action = body.action
  if (!['open', 'resume', 'activity', 'complete'].includes(action)) courseError('Acción inválida.')
  try {
    return await usePrisma().$transaction(async (tx) => {
      const enrollment = await tx.courseEnrollment.findFirst({ where: {
        courseId, course: { companyId, status: 'PUBLICADO' }, employee: { companyId, userId, contracts: { some: active } },
      } })
      if (!enrollment) courseError('Curso no disponible para este trabajador.', 403)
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
        if (action === 'complete') courseError('Entrega la evaluación para finalizar.')
        const increment = exam?.id === id && exam.lastAt?.getTime() === previous ? delta : 0
        return tx.examAttempt.update({
          where: { id, employeeId, exam: { courseId }, submittedAt: null, expiresAt: { gt: now } },
          data: { lastAt: now, activeMs: { increment } }, select: { lastAt: true, activeMs: true },
        })
      }
      const nodeId = examId(body.nodeId)
      const node = await tx.courseNode.findFirst({ where: { id: nodeId, courseId, kind: 'LECCION' } })
      if (!node) courseError('Lección no disponible.', 404)
      const where = { nodeId_employeeId: { nodeId, employeeId } }
      const record = await tx.lessonProgress.findUnique({ where })
      if (!record) {
        if (action !== 'open') courseError('Abre la lección antes de continuar.')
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
})
