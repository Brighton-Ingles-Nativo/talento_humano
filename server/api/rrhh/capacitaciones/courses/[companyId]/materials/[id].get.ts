import { hrContext } from '../../../../../../domains/rrhh/context'
import { createReadStream } from 'node:fs'
import { organizationId } from '../../../../../../core/companies/company'
import { extension, materialTypes } from '#shared/utils/courses'
import { getMaterial } from '../../../../../../domains/rrhh/capacitaciones/services/get-material'

export default defineEventHandler(async (event) => {
  const { companyId } = await hrContext(event)
  const id = organizationId(event)
  const { file, path } = await getMaterial(companyId, id)
  setHeader(event, 'Content-Type', materialTypes[extension(file.name)]!)
  setHeader(event, 'Content-Disposition', "attachment; filename*=UTF-8''" + encodeURIComponent(file.name))
  setHeader(event, 'X-Content-Type-Options', 'nosniff')
  return sendStream(event, createReadStream(path.absolute))
})
