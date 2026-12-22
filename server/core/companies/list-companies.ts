import { companySelect, serializeCompany } from './company'
import { usePrisma } from '../../utils/prisma'

export async function listCompanies() {
  const companies = await usePrisma().company.findMany({ select: companySelect, orderBy: { legalName: 'asc' } })
  return companies.map(serializeCompany)
}
