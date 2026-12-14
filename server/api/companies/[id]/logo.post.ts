import { companySelect, organizationId, requireCompany, requireCompanySession, serializeCompany } from '../../../utils/company'
import { readCompanyLogo } from '../../../utils/company-logo'
import { usePrisma } from '../../../utils/prisma'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  const id = organizationId(event)
  await requireCompany(id)
  const logo = await readCompanyLogo(event)
  return serializeCompany(await usePrisma().company.update({
    where: { id }, data: { logo: new Uint8Array(logo), logoUpdatedAt: new Date() }, select: companySelect,
  }))
})
