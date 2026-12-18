import { courseContext, courseContents } from '../../../utils/courses'

export default defineEventHandler(async (event) => {
  const { companyId, active } = await courseContext(event)
  const db = usePrisma()
  const [courses, workers] = await Promise.all([
    db.course.findMany({
      where: { companyId }, orderBy: { updatedAt: 'desc' },
      include: { nodes: courseContents, enrollments: { select: {
        employeeId: true, assignedAt: true, employee: { select: { fullName: true } },
      }, orderBy: { assignedAt: 'desc' } } },
    }),
    db.employee.findMany({
      where: { companyId, contracts: { some: active } }, orderBy: { fullName: 'asc' },
      select: { id: true, fullName: true, dni: true, contracts: {
        where: active, orderBy: { startDate: 'desc' }, take: 1,
        select: { area: true, position: true, branch: { select: { name: true } } },
      } },
    }),
  ])
  return { courses, workers: workers.map(w => ({
    id: w.id, name: w.fullName, dni: w.dni, area: w.contracts[0]!.area, position: w.contracts[0]!.position, branch: w.contracts[0]!.branch.name,
  })) }
})
