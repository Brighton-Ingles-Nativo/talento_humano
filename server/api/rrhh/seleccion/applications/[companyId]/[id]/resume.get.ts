import { openingContext } from '../../../../../../domains/rrhh/seleccion/services/openings'
import { organizationId } from '../../../../../../core/companies/company'
import { getResume } from '../../../../../../domains/rrhh/seleccion/services/get-resume'

export default defineEventHandler(async (event) => {
  const { companyId } = await openingContext(event)
  const id = organizationId(event)
  const result = await getResume(companyId, id)
  setHeader(event, 'Content-Type', 'application/pdf')
  setHeader(event, 'Content-Disposition', 'attachment; filename="CV.pdf"')
  setHeader(event, 'X-Content-Type-Options', 'nosniff')
  return result
})
