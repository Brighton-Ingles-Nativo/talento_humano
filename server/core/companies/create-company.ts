import type { readCompanyInput } from './company'
import { companySelect, handleOrganizationError, serializeCompany } from './company'
import { usePrisma } from '../../utils/prisma'

export async function createCompany(data: Awaited<ReturnType<typeof readCompanyInput>>) {
  try {
    const company = await usePrisma().company.create({ data, select: companySelect })
    return serializeCompany(company)
  }
  catch (error) { handleOrganizationError(error, 'company') }
}
