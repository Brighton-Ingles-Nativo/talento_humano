import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { wellnessContext } from '../../../../domains/rrhh/bienestar/policies/wellness'
import { organizationId } from '../../../../core/companies/company'
import { uploadsDirectory } from '../../../../core/storage/uploads'
import { wellnessTypes } from '#shared/utils/wellness'
import { extension } from '#shared/utils/courses'
import { getEvidence } from '../../../../domains/rrhh/bienestar/services/get-evidence'

export default defineEventHandler(async (event) => {
  const companyId = await wellnessContext(event)
  const path = await getEvidence(companyId, organizationId(event))
  setHeader(event, 'Content-Type', wellnessTypes[extension(path)]!)
  setHeader(event, 'X-Content-Type-Options', 'nosniff')
  return readFile(join(uploadsDirectory, path))
})
