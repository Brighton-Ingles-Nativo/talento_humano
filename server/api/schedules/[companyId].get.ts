import { requireCompanySession, organizationId } from '../../utils/company'
import { loadPlanner } from '../../utils/schedules'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  return loadPlanner(usePrisma(), organizationId(event, 'companyId'))
})
