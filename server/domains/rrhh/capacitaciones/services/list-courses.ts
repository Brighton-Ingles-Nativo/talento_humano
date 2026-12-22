import { usePrisma } from '../../../../utils/prisma'
import type { hrContext } from '../../context'
import { examSummary } from '#shared/utils/exams'
import { courseContents } from './courses'

export async function listCourses(context: Awaited<ReturnType<typeof hrContext>>) {
  const { companyId, active } = context
  const db = usePrisma()
  const [courses, workers, areas] = await Promise.all([
    db.course.findMany({
      where: { companyId }, orderBy: { updatedAt: 'desc' },
      include: { areas: { orderBy: [{ branch: { name: 'asc' } }, { name: 'asc' }], select: { id: true, name: true, branch: { select: { name: true } } } }, nodes: courseContents, exams: { orderBy: { title: 'asc' }, select: {
        id: true, title: true, enabled: true, required: true,
        minimum: true, minutes: true, tries: true, nodeId: true,
        attempts: { select: { employeeId: true, submittedAt: true, score: true, expiresAt: true } },
        _count: { select: { items: true } },
      } }, enrollments: { select: {
        employeeId: true, assignedAt: true, automatic: true, employee: { select: { fullName: true } },
      }, orderBy: { assignedAt: 'desc' } } },
    }),
    db.employee.findMany({
      where: { companyId, contracts: { some: active } }, orderBy: { fullName: 'asc' },
      select: { id: true, fullName: true, dni: true, contracts: {
        where: active, orderBy: { startDate: 'desc' }, take: 1,
        select: { branchId: true, branchArea: { select: { id: true, name: true } }, position: true, branch: { select: { name: true } } },
      } },
    }),
    db.branchArea.findMany({
      where: { branch: { companyId, active: true } },
      select: { id: true, name: true, branch: { select: { name: true } } },
      orderBy: [{ branch: { name: 'asc' } }, { name: 'asc' }],
    }),
  ])
  const summaries = courses.map((course) => {
    const enrolled = new Set(course.enrollments.map(e => e.employeeId))
    const exams = course.exams.map(({ attempts, ...exam }) => {
      const stats = examSummary(enrolled, exam.minimum, attempts)
      return { ...exam, stats, _count: { ...exam._count, attempts: stats.pending } }
    })
    return { ...course, exams }
  })
  return { courses: summaries, areas, workers: workers.map(w => ({
    id: w.id, name: w.fullName, dni: w.dni, branchId: w.contracts[0]!.branchId,
    areaId: w.contracts[0]!.branchArea.id, area: w.contracts[0]!.branchArea.name, position: w.contracts[0]!.position, branch: w.contracts[0]!.branch.name,
  })) }
}
