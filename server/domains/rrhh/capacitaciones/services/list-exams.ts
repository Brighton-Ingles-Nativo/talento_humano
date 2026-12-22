import { loadExams } from '../repositories/list-exams'
import { validId as examId } from '../../validation'

export async function listExams(companyId: string, query: Record<string, unknown>) {
  const [bank, exams] = await loadExams(companyId, examId(query.courseId))
  return { bank, exams }
}
