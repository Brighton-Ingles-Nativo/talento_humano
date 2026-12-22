import { requireCompanySession } from '../../../../../core/auth/session'
import { organizationId, readBranchInput } from '../../../../../core/companies/company'
import { createBranch } from '../../../../../core/companies/create-branch'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  const companyId = organizationId(event)
  const result = await createBranch(companyId, await readBranchInput(event))
  setResponseStatus(event, 201)
  return result
})
