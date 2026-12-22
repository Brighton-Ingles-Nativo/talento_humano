import { usePrisma } from '../../../../utils/prisma'
import { examItems } from './exam-items'

export function loadExams(companyId: string, courseId: string) {
  const db = usePrisma()
  return Promise.all([
    db.academicQuestion.findMany({ where: { companyId }, orderBy: { category: 'asc' }, include: { _count: { select: { items: true } } } }),
    db.academicExam.findMany({
      where: { courseId, course: { companyId } }, orderBy: { title: 'asc' },
      include: {
        items: examItems,
        attempts: { orderBy: { startedAt: 'desc' }, include: { employee: { select: { fullName: true } } } },
      },
    }),
  ])
}
