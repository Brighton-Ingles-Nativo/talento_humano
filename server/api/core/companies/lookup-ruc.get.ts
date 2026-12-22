import { requireCompanySession } from '../../../core/auth/session'
import { lookupCompany } from '../../../core/companies/lookup-company'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  return lookupCompany(getQuery(event))
})
