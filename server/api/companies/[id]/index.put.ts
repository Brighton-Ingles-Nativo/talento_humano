import { companySelect, handleOrganizationError, organizationId, readCompanyInput, requireCompany, requireCompanySession, serializeCompany } from '../../../utils/company'
import { usePrisma } from '../../../utils/prisma'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  const id = organizationId(event)
  await requireCompany(id)
  const data = await readCompanyInput(event)
  try { return serializeCompany(await usePrisma().company.update({ where: { id }, data, select: companySelect })) }
  catch (error) { handleOrganizationError(error, 'company') }
})
