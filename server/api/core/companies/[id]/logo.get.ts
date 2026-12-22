import { requireCompanySession } from '../../../../core/auth/session'
import { organizationId } from '../../../../core/companies/company'
import { getLogo } from '../../../../core/companies/get-logo'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event, true)
  const id = organizationId(event)
  const result = await getLogo(id)
  setHeader(event, 'content-type', 'image/webp')
  setHeader(event, 'x-content-type-options', 'nosniff')
  return result
})
