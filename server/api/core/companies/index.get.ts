import { requireCompanySession } from '../../../core/auth/session'
import { listCompanies } from '../../../core/companies/list-companies'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  return listCompanies()
})
