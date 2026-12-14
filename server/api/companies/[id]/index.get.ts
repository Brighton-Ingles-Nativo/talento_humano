import { companySelect, organizationId, requireCompanySession, serializeCompany } from '../../../utils/company'
import { usePrisma } from '../../../utils/prisma'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  const record = await usePrisma().company.findUnique({
    where: { id: organizationId(event) },
    select: { ...companySelect, branches: { orderBy: [{ isMain: 'desc' }, { name: 'asc' }] } },
  })
  if (!record) throw createError({ statusCode: 404, message: 'No se encontró la empresa.' })
  return { company: serializeCompany(record), branches: record.branches }
})
