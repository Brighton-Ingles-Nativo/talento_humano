import { readFile } from 'node:fs/promises'
import { logoFile } from '../../../utils/uploads'
import { organizationId, requireCompanySession } from '../../../utils/company'
import { usePrisma } from '../../../utils/prisma'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event, true)
  const id = organizationId(event)
  const company = await usePrisma().company.findUnique({ where: { id }, select: { logoPath: true } })
  if (!company?.logoPath) throw createError({ statusCode: 404, message: 'La empresa no tiene un logo.' })
  setHeader(event, 'content-type', 'image/webp')
  setHeader(event, 'x-content-type-options', 'nosniff')
  return readFile(logoFile(id, company.logoPath)).catch(() => { throw createError({ statusCode: 404, message: 'Logo no disponible.' }) })
})
