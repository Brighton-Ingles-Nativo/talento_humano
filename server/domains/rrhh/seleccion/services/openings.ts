import type { H3Event } from 'h3'
import { requireCompanySession } from '../../../../core/auth/session'
import { organizationId } from '../../../../core/companies/company'

export async function openingContext(event: H3Event) {
  const user = await requireCompanySession(event)
  return { userId: user.id, companyId: organizationId(event, 'companyId') }
}
