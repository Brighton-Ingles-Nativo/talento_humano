import { organizationId, requireCompanySession } from '../../../utils/company'
import { replaceLogo } from '../../../utils/logo-storage'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  const id = organizationId(event)
  return replaceLogo(id, null)
})
