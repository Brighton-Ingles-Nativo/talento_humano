import { requireCompanySession } from '../../../../core/auth/session'
import { organizationId } from '../../../../core/companies/company'
import { pendingPublications } from '../../../../domains/rrhh/comunicaciones/services/pending-publications'

export default defineEventHandler(async (event) => {
  const { id: userId } = await requireCompanySession(event)
  const companyId = organizationId(event, 'companyId')
  return pendingPublications(userId, companyId)
})
