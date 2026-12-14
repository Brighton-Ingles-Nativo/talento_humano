import { organizationId, requireCompanySession } from '../../../utils/company'
import { usePrisma } from '../../../utils/prisma'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event, true)
  const company = await usePrisma().company.findUnique({ where: { id: organizationId(event) }, select: { logo: true } })
  if (!company?.logo) throw createError({ statusCode: 404, message: 'La empresa no tiene un logo.' })
  setHeader(event, 'content-type', 'image/webp')
  setHeader(event, 'x-content-type-options', 'nosniff')
  return Buffer.from(company.logo)
})
