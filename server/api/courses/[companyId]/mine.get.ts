import { courseContext, courseContents } from '../../../utils/courses'

export default defineEventHandler(async (event) => {
  const { companyId, userId, active } = await courseContext(event)
  return usePrisma().courseEnrollment.findMany({
    where: { employee: { companyId, userId, contracts: { some: active } }, course: { companyId, status: 'PUBLICADO' } },
    orderBy: { assignedAt: 'desc' },
    select: { assignedAt: true, course: { select: { id: true, title: true, description: true, category: true, nodes: courseContents } } },
  })
})
