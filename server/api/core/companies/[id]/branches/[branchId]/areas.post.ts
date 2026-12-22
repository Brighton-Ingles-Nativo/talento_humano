import { requireCompanySession } from '../../../../../../core/auth/session'
import { organizationId } from '../../../../../../core/companies/company'
import { saveArea } from '../../../../../../core/companies/save-area'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  const companyId = organizationId(event)
  const branchId = organizationId(event, 'branchId')
  return saveArea(companyId, branchId, await readBody(event))
})
