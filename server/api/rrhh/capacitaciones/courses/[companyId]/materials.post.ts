import { hrContext } from '../../../../../domains/rrhh/context'
import { hrError } from '../../../../../domains/rrhh/validation'
import { maxMaterial } from '#shared/utils/courses'
import { uploadMaterial } from '../../../../../domains/rrhh/capacitaciones/services/upload-material'

export default defineEventHandler(async (event) => {
  const { companyId } = await hrContext(event)
  if (Number(getHeader(event, 'content-length')) > maxMaterial + 65536) hrError('El archivo supera los 100 MB.', 413)
  return uploadMaterial(companyId, await readMultipartFormData(event))
})
