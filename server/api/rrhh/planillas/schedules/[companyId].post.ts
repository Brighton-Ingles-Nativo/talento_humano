import { requireCompanySession } from '../../../../core/auth/session'
import { organizationId } from '../../../../core/companies/company'
import { saveSchedule } from '../../../../domains/rrhh/planillas/services/save-schedule'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  const companyId = organizationId(event, 'companyId')
  return saveSchedule(companyId, await readBody(event))
})
