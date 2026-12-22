import { attendanceContext } from '../../../../../domains/rrhh/planillas/services/attendance'
import { organizationId } from '../../../../../core/companies/company'
import { getJustification } from '../../../../../domains/rrhh/planillas/services/get-justification'

export default defineEventHandler(async (event) => {
  const { companyId } = await attendanceContext(event)
  const id = organizationId(event)
  const result = await getJustification(companyId, id)
  setHeader(event, 'content-type', 'application/pdf')
  setHeader(event, 'content-disposition', 'attachment; filename="sustento.pdf"')
  return result
})
