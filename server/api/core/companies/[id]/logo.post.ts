import { requireCompanySession } from '../../../../core/auth/session'
import { organizationId } from '../../../../core/companies/company'
import { readCompanyLogo } from '../../../../core/companies/company-logo'
import { replaceLogo } from '../../../../core/storage/logo-storage'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  const id = organizationId(event)
  return replaceLogo(id, await readCompanyLogo(event))
})
