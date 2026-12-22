import { requireCompanySession } from '../../../../core/auth/session'
import { organizationId, readCompanyInput, requireCompany } from '../../../../core/companies/company'
import { updateCompany } from '../../../../core/companies/update-company'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  const id = organizationId(event)
  await requireCompany(id)
  return updateCompany(id, await readCompanyInput(event))
})
