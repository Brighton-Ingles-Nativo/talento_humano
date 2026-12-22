import { usePrisma } from '../../../../utils/prisma'
import type { hrContext } from '../../context'
import { hrError, validId as examId } from '../../validation'

export async function getProgress(context: Awaited<ReturnType<typeof hrContext>>, query: Record<string, unknown>) {
  const { companyId, active } = context
  const id = examId(query.courseId)
  const course = await usePrisma().course.findFirst({
    where: { id, companyId },
    select: {
      enrollments: { orderBy: { assignedAt: 'desc' }, select: {
        employeeId: true, assignedAt: true,
        employee: { select: {
          fullName: true, dni: true, contracts: { where: active, orderBy: { startDate: 'desc' }, take: 1,
            select: { position: true, branch: { select: { name: true } }, branchArea: { select: { name: true } } } },
          lessonProgress: { where: { node: { courseId: id } } },
          examAttempts: { where: { exam: { courseId: id } }, orderBy: { startedAt: 'desc' },
            select: { examId: true, number: true, startedAt: true, submittedAt: true, expiresAt: true,
              score: true, gradedAt: true, lastAt: true, activeMs: true, retake: true } },
        } },
      } },
      nodes: { select: { id: true, title: true, kind: true, parentId: true, position: true } },
      exams: { orderBy: { title: 'asc' }, select: {
        id: true, title: true, nodeId: true, minimum: true, tries: true, minutes: true, enabled: true, required: true,
      } },
    },
  })
  if (!course) hrError('Curso no disponible.', 404)
  return course
}
