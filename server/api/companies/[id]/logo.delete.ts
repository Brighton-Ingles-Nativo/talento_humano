import { companySelect, organizationId, requireCompany, requireCompanySession, serializeCompany } from '../../../utils/company'
import { usePrisma } from '../../../utils/prisma'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  const id = organizationId(event)
  await requireCompany(id)
  return serializeCompany(await usePrisma().company.update({ where: { id }, data: { logo: null, logoUpdatedAt: null }, select: companySelect }))
})
