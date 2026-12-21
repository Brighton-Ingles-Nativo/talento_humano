import { createReadStream } from 'node:fs'
import { organizationId } from '../../../../utils/company'
import { courseContext, courseError, materialPath } from '../../../../utils/courses'
import { extension, materialTypes } from '#shared/utils/courses'

export default defineEventHandler(async (event) => {
  const { companyId } = await courseContext(event)
  const id = organizationId(event)
  const file = await usePrisma().courseMaterial.findFirst({
    where: { id, node: { course: { companyId } } }, include: { node: { select: { courseId: true } } },
  })
  if (!file) courseError('Material no disponible.', 404)
  const path = materialPath(companyId, file.node.courseId, id, file.name)
  if (path.relative !== file.path) courseError('Ruta no disponible.', 404)
  setHeader(event, 'Content-Type', materialTypes[extension(file.name)]!)
  setHeader(event, 'Content-Disposition', "attachment; filename*=UTF-8''" + encodeURIComponent(file.name))
  setHeader(event, 'X-Content-Type-Options', 'nosniff')
  return sendStream(event, createReadStream(path.absolute))
})
