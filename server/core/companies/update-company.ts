import type { readCompanyInput } from './company'
import { companySelect, handleOrganizationError, serializeCompany } from './company'
import { usePrisma } from '../../utils/prisma'

export async function updateCompany(id: string, data: Awaited<ReturnType<typeof readCompanyInput>>) {
  try { return serializeCompany(await usePrisma().company.update({ where: { id }, data, select: companySelect })) }
  catch (error) { handleOrganizationError(error, 'company') }
}
