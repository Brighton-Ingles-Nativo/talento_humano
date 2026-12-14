import { companySelect, requireCompanySession, serializeCompany } from '../../utils/company'
import { usePrisma } from '../../utils/prisma'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  const companies = await usePrisma().company.findMany({ select: companySelect, orderBy: { legalName: 'asc' } })
  return companies.map(serializeCompany)
})
