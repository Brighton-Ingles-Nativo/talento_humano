import { requireCompanySession } from '../../../../core/auth/session'
import { organizationId } from '../../../../core/companies/company'
import { getPlanner } from '../../../../domains/rrhh/planillas/services/schedules'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  return getPlanner(organizationId(event, 'companyId'))
})
