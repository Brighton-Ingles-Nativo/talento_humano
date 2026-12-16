import { organizationId, requireCompanySession } from '../../../utils/company'
import { readCompanyLogo } from '../../../utils/company-logo'
import { replaceLogo } from '../../../utils/logo-storage'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  const id = organizationId(event)
  return replaceLogo(id, await readCompanyLogo(event))
})
