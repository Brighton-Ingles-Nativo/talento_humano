import { hrContext } from '../../../../../domains/rrhh/context'
import { saveExam } from '../../../../../domains/rrhh/capacitaciones/services/save-exam'

export default defineEventHandler(async (event) => {
  const { companyId } = await hrContext(event)
  return saveExam(companyId, await readBody(event))
})
