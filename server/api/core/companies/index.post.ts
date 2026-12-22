import { requireCompanySession } from '../../../core/auth/session'
import { readCompanyInput } from '../../../core/companies/company'
import { createCompany } from '../../../core/companies/create-company'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  const result = await createCompany(await readCompanyInput(event))
  setResponseStatus(event, 201)
  return result
})
