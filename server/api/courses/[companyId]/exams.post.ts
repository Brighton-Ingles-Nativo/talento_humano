import { courseContext, courseError, courseText } from '../../../utils/courses'
import { examConflict, examId, examItems, examNumber } from '../../../utils/academic'
import { gradeExam } from '#shared/utils/exams'

export default defineEventHandler(async (event) => {
  const { companyId } = await courseContext(event)
  const b = await readBody(event)
  const courseId = examId(b?.courseId)
  try {
    const created = await usePrisma().$transaction(async (tx) => {
      const course = await tx.course.findFirst({ where: { id: courseId, companyId } })
      if (!course) courseError('Curso no disponible.', 404)
      if (b.action === 'question') {
        if (!Array.isArray(b.options) || b.options.length === 1 || b.options.length > 8) courseError('Revisa las alternativas.')
        const options: string[] = b.options.map((o: unknown) => courseText(o, 500))
        if (new Set(options.map(o => o.toLowerCase())).size !== options.length) courseError('Hay alternativas repetidas.')
        const correct = options.length ? examNumber(b.correct, options.length - 1, 0) : null
        return tx.academicQuestion.create({ data: { companyId, options, correct, category: courseText(b.category, 80), prompt: courseText(b.prompt, 2000) }, select: { id: true } })
      }
      if (b.action === 'removeQuestion') {
        await tx.academicQuestion.delete({ where: { id: examId(b.id), companyId, items: { none: {} } } })
        return
      }
      const exam = b.id ? await tx.academicExam.findFirst({
        where: { id: examId(b.id), courseId }, include: { items: examItems, _count: { select: { attempts: true } } },
      }) : null
      if (b.id && !exam) courseError('Evaluación no disponible.', 404)
      if (b.action === 'save') {
        if (exam?.enabled || exam?._count.attempts) courseError('Solo se editan evaluaciones inactivas sin intentos.')
        const nodeId = b.nodeId ? examId(b.nodeId) : null
        if (nodeId && !await tx.courseNode.findFirst({ where: { id: nodeId, courseId, kind: { in: ['MODULO', 'SESION'] } } })) courseError('Selecciona un módulo o sesión del curso.')
        if (!Array.isArray(b.items) || !b.items.length || b.items.length > 100) courseError('Selecciona de 1 a 100 preguntas.')
        const items = b.items.map((i: { questionId: string, weight: number }, position: number) => ({
          position, questionId: examId(i?.questionId), weight: examNumber(i?.weight, 100),
        }))
        if (await tx.academicQuestion.count({ where: { companyId, id: { in: items.map((i: { questionId: string }) => i.questionId) } } }) !== items.length) courseError('Hay preguntas repetidas o no disponibles.')
        const data = { required: b.required !== false, title: courseText(b.title, 180), nodeId, minutes: examNumber(b.minutes, 1440), tries: examNumber(b.tries, 100), minimum: examNumber(b.minimum, 100) }
        if (exam) await tx.academicExam.update({ where: { id: exam.id }, data: { ...data, items: { deleteMany: {}, create: items } } })
        else await tx.academicExam.create({ data: { courseId, ...data, items: { create: items } } })
        return
      }
      if (!exam) courseError('Selecciona la evaluación.')
      if (b.action === 'toggle') {
        if (exam.enabled && exam.required && course.status === 'PUBLICADO' && !await tx.academicExam.count({
          where: { courseId, enabled: true, required: true, id: { not: exam.id } },
        })) courseError('Activa otro examen obligatorio o pasa el curso a borrador antes de desactivar este examen.')
        await tx.academicExam.update({ where: { id: exam.id }, data: { enabled: !exam.enabled } })
        return
      }
      if (b.action === 'delete') {
        if (exam.enabled || exam._count.attempts) courseError('Solo se eliminan evaluaciones inactivas sin intentos.')
        await tx.academicExam.delete({ where: { id: exam.id } })
        return
      }
      const attempt = await tx.examAttempt.findFirst({ where: { id: examId(b.attemptId), examId: exam.id } })
      if (!attempt) courseError('Intento no disponible.')
      if (b.action === 'grade' && attempt.submittedAt && attempt.score === null && Array.isArray(b.marks)) {
        const data = gradeExam(exam.items, attempt.answers, b.marks)
        if (data.score === null) courseError('Califica cada respuesta de desarrollo de 0 a 100.')
        await tx.examAttempt.update({ where: { id: attempt.id }, data: { ...data, gradedAt: new Date() } })
        return
      }
      if (b.action === 'retake' && !attempt.retake && (attempt.submittedAt ? attempt.score !== null && attempt.score < exam.minimum : attempt.expiresAt <= new Date())) {
        const history = await tx.examAttempt.findMany({ where: { examId: exam.id, employeeId: attempt.employeeId } })
        if (history.length !== attempt.number || history.length < exam.tries + history.filter(a => a.retake).length) courseError('Todavía hay intentos disponibles.')
        await tx.examAttempt.update({ where: { id: attempt.id }, data: { retake: true } })
        return
      }
      courseError('Acción no disponible para este intento.')
    }, { isolationLevel: 'Serializable' })
    return { ok: true, questionId: created?.id }
  }
  catch (error) { examConflict(error) }
})
