import { courseContext, courseError } from '../../../utils/courses'
import { examId } from '../../../utils/academic'

export default defineEventHandler(async (event) => {
  const { companyId, active } = await courseContext(event)
  const id = examId(getQuery(event).courseId)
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
  if (!course) courseError('Curso no disponible.', 404)
  return course
})
