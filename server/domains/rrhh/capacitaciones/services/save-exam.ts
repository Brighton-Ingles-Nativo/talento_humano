import { requireEditableExam } from '../policies/exam'
import { examNumber } from '../validations/exam'
import { usePrisma } from '../../../../utils/prisma'
import { hrError, hrText, validId as examId } from '../../validation'
import { examConflict } from './academic'
import { examItems } from '../repositories/exam-items'
import { gradeExam } from '#shared/utils/exams'

export async function saveExam(companyId: string, b: Record<string, unknown>) {
  const courseId = examId(b?.courseId)
  try {
    const created = await usePrisma().$transaction(async (tx) => {
      const course = await tx.course.findFirst({ where: { id: courseId, companyId } })
      if (!course) hrError('Curso no disponible.', 404)
      if (b.action === 'question') {
        if (!Array.isArray(b.options) || b.options.length === 1 || b.options.length > 8) hrError('Revisa las alternativas.')
        const options: string[] = b.options.map((o: unknown) => hrText(o, 500))
        if (new Set(options.map(o => o.toLowerCase())).size !== options.length) hrError('Hay alternativas repetidas.')
        const correct = options.length ? examNumber(b.correct, options.length - 1, 0) : null
        return tx.academicQuestion.create({ data: { companyId, options, correct, category: hrText(b.category, 80), prompt: hrText(b.prompt, 2000) }, select: { id: true } })
      }
      if (b.action === 'removeQuestion') {
        await tx.academicQuestion.delete({ where: { id: examId(b.id), companyId, items: { none: {} } } })
        return
      }
      const exam = b.id ? await tx.academicExam.findFirst({
        where: { id: examId(b.id), courseId }, include: { items: examItems, _count: { select: { attempts: true } } },
      }) : null
      if (b.id && !exam) hrError('Evaluación no disponible.', 404)
      if (b.action === 'save') {
        if (exam) requireEditableExam(exam, 'editar')
        const nodeId = b.nodeId ? examId(b.nodeId) : null
        if (nodeId && !await tx.courseNode.findFirst({ where: { id: nodeId, courseId, kind: { in: ['MODULO', 'SESION'] } } })) hrError('Selecciona un módulo o sesión del curso.')
        if (!Array.isArray(b.items) || !b.items.length || b.items.length > 100) hrError('Selecciona de 1 a 100 preguntas.')
        const items = b.items.map((i: { questionId: string, weight: number }, position: number) => ({
          position, questionId: examId(i?.questionId), weight: examNumber(i?.weight, 100),
        }))
        if (await tx.academicQuestion.count({ where: { companyId, id: { in: items.map((i: { questionId: string }) => i.questionId) } } }) !== items.length) hrError('Hay preguntas repetidas o no disponibles.')
        const data = { required: b.required !== false, title: hrText(b.title, 180), nodeId, minutes: examNumber(b.minutes, 1440), tries: examNumber(b.tries, 100), minimum: examNumber(b.minimum, 100) }
        if (exam) await tx.academicExam.update({ where: { id: exam.id }, data: { ...data, items: { deleteMany: {}, create: items } } })
        else await tx.academicExam.create({ data: { courseId, ...data, items: { create: items } } })
        return
      }
      if (!exam) hrError('Selecciona la evaluación.')
      if (b.action === 'toggle') {
        await tx.academicExam.update({ where: { id: exam.id }, data: { enabled: !exam.enabled } })
        return
      }
      if (b.action === 'delete') {
        requireEditableExam(exam, 'eliminar')
        await tx.academicExam.delete({ where: { id: exam.id } })
        return
      }
      const attempt = await tx.examAttempt.findFirst({ where: { id: examId(b.attemptId), examId: exam.id } })
      if (!attempt) hrError('Intento no disponible.')
      if (b.action === 'grade' && attempt.submittedAt && attempt.score === null && Array.isArray(b.marks)) {
        const data = gradeExam(exam.items, attempt.answers, b.marks)
        if (data.score === null) hrError('Califica cada respuesta de desarrollo de 0 a 100.')
        await tx.examAttempt.update({ where: { id: attempt.id }, data: { ...data, gradedAt: new Date() } })
        return
      }
      if (b.action === 'retake' && !attempt.retake && (attempt.submittedAt ? attempt.score !== null && attempt.score < exam.minimum : attempt.expiresAt <= new Date())) {
        const history = await tx.examAttempt.findMany({ where: { examId: exam.id, employeeId: attempt.employeeId } })
        if (history.length !== attempt.number || history.length < exam.tries + history.filter(a => a.retake).length) hrError('Todavía hay intentos disponibles.')
        await tx.examAttempt.update({ where: { id: attempt.id }, data: { retake: true } })
        return
      }
      hrError('Acción no disponible para este intento.')
    }, { isolationLevel: 'Serializable' })
    return { ok: true, questionId: created?.id }
  }
  catch (error) { examConflict(error) }
}
