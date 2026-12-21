import { courseContext, courseContents } from '../../../utils/courses'

export default defineEventHandler(async (event) => {
  const { companyId, userId, active } = await courseContext(event)
  return usePrisma().courseEnrollment.findMany({
    where: { employee: { companyId, userId, contracts: { some: active } }, course: { companyId, status: 'PUBLICADO' } },
    orderBy: { assignedAt: 'desc' },
    select: { assignedAt: true, course: { select: {
      id: true, title: true, description: true, category: true, nodes: {
        ...courseContents, select: { ...courseContents.select, progress: {
          where: { employee: { userId } }, select: { startedAt: true, lastAt: true, completedAt: true, activeMs: true },
        } },
      },
      exams: {
        where: { enabled: true },
        select: {
          id: true, title: true, nodeId: true, required: true, enabled: true, minutes: true, tries: true, minimum: true,
          attempts: {
            where: { employee: { userId } }, orderBy: { number: 'desc' },
            select: { number: true, startedAt: true, expiresAt: true, submittedAt: true, gradedAt: true, score: true, retake: true },
          },
        },
      },
    } } },
  })
})
