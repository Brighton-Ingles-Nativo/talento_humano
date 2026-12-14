import { companySelect, handleOrganizationError, readCompanyInput, requireCompanySession, serializeCompany } from '../../utils/company'
import { usePrisma } from '../../utils/prisma'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  const data = await readCompanyInput(event)
  try {
    const company = await usePrisma().company.create({ data, select: companySelect })
    setResponseStatus(event, 201)
    return serializeCompany(company)
  }
  catch (error) { handleOrganizationError(error, 'company') }
})
