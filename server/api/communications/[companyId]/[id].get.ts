import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { laborContext } from '../../../utils/labor'
import { organizationId } from '../../../utils/company'
import { courseError } from '../../../utils/courses'
import { uploadsDirectory } from '../../../utils/uploads'
import type { NoticeFile } from '#shared/utils/communications'
import { extension } from '#shared/utils/courses'
import { wellnessTypes } from '#shared/utils/wellness'

export default defineEventHandler(async (event) => {
  const { manager, employeeId, companyId } = await laborContext(event)
  const id = organizationId(event)
  const post = await usePrisma().publication.findFirst({
    where: { id, kind: 'notice', companyId, ...(!manager && { start: { lte: new Date() }, recipients: { some: { employeeId } } }) },
  })
  const file = (post?.files as unknown as NoticeFile[] | undefined)?.find(f => f.id === getQuery(event).file)
  if (!file) courseError('Archivo no disponible.', 404)
  setHeader(event, 'Content-Type', wellnessTypes[extension(file.name)]!)
  setHeader(event, 'X-Content-Type-Options', 'nosniff')
  return readFile(join(uploadsDirectory, 'company', companyId, 'comunicados', id, file.id))
})
