import { hrContext } from '../../../../../domains/rrhh/context'
import { listExams } from '../../../../../domains/rrhh/capacitaciones/services/list-exams'

export default defineEventHandler(async (event) => {
  const { companyId } = await hrContext(event)
  return listExams(companyId, getQuery(event))
})
