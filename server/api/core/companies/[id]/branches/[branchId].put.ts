import { requireCompanySession } from '../../../../../core/auth/session'
import { organizationId, readBranchInput } from '../../../../../core/companies/company'
import { updateBranch } from '../../../../../core/companies/update-branch'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  const companyId = organizationId(event)
  const id = organizationId(event, 'branchId')
  return updateBranch(companyId, id, await readBranchInput(event))
})
