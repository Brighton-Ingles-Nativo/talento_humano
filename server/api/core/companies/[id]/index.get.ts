import { requireCompanySession } from '../../../../core/auth/session'
import { organizationId } from '../../../../core/companies/company'
import { getCompany } from '../../../../core/companies/get-company'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  return getCompany(organizationId(event))
})
