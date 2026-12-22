import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { laborContext } from '../../../../domains/rrhh/personal/policies/labor'
import { organizationId } from '../../../../core/companies/company'
import { uploadsDirectory } from '../../../../core/storage/uploads'
import { extension } from '#shared/utils/courses'
import { wellnessTypes } from '#shared/utils/wellness'
import { getAttachment } from '../../../../domains/rrhh/comunicaciones/services/get-attachment'

export default defineEventHandler(async (event) => {
  const context = await laborContext(event)
  const id = organizationId(event)
  const file = await getAttachment(context, id, getQuery(event))
  setHeader(event, 'Content-Type', wellnessTypes[extension(file.name)]!)
  setHeader(event, 'X-Content-Type-Options', 'nosniff')
  return readFile(join(uploadsDirectory, 'company', context.companyId, 'comunicados', id, file.id))
})
