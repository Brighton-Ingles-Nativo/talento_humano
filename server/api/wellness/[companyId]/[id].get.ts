import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { wellnessContext } from '../../../utils/wellness'
import { organizationId } from '../../../utils/company'
import { uploadsDirectory } from '../../../utils/uploads'
import { wellnessTypes } from '#shared/utils/wellness'
import { extension } from '#shared/utils/courses'

export default defineEventHandler(async (event) => {
  const companyId = await wellnessContext(event)
  const entry = await usePrisma().wellnessEntry.findFirst({ where: { id: organizationId(event), activity: { companyId } } })
  if (!entry?.path) throw createError({ statusCode: 404, message: 'Archivo no disponible.' })
  setHeader(event, 'Content-Type', wellnessTypes[extension(entry.path)]!)
  setHeader(event, 'X-Content-Type-Options', 'nosniff')
  return readFile(join(uploadsDirectory, entry.path))
})
