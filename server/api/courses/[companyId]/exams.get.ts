import { courseContext } from '../../../utils/courses'
import { examId, examItems } from '../../../utils/academic'

export default defineEventHandler(async (event) => {
  const { companyId } = await courseContext(event)
  const courseId = examId(getQuery(event).courseId)
  const db = usePrisma()
  const [bank, exams] = await Promise.all([
    db.academicQuestion.findMany({ where: { companyId }, orderBy: { category: 'asc' }, include: { _count: { select: { items: true } } } }),
    db.academicExam.findMany({
      where: { courseId, course: { companyId } }, orderBy: { title: 'asc' },
      include: {
        items: examItems,
        attempts: { orderBy: { startedAt: 'desc' }, include: { employee: { select: { fullName: true } } } },
      },
    }),
  ])
  return { bank, exams }
})
