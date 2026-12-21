import { randomUUID } from 'node:crypto'
import { dirname } from 'node:path'
import { mkdir, writeFile, unlink } from 'node:fs/promises'
import { maxMaterial } from '#shared/utils/courses'
import { courseContext, courseConflict, courseError, materialPath, validMaterial } from '../../../utils/courses'

export default defineEventHandler(async (event) => {
  const { companyId } = await courseContext(event)
  if (Number(getHeader(event, 'content-length')) > maxMaterial + 65536) courseError('El archivo supera los 100 MB.', 413)
  const parts = await readMultipartFormData(event)
  const field = (key: string) => parts?.find(p => p.name === key)?.data.toString() ?? ''
  const nodeId = field('nodeId')
  const version = Number(field('version'))
  const file = parts?.find(p => p.name === 'file')
  const name = file?.filename?.split(/[\\/]/).pop()?.trim()
  if (!file || !name || name.length > 240 || file.data.length > maxMaterial || !validMaterial(name, file.data)) {
    courseError('Adjunta un PDF, DOCX, PPTX, MP4 o WebM válido de hasta 100 MB.')
  }
  if (!/^[a-f0-9-]{36}$/i.test(nodeId) || !Number.isInteger(version)) courseError('Lección inválida.')
  const db = usePrisma()
  const node = await db.courseNode.findFirst({
    where: { id: nodeId, kind: 'LECCION', course: { companyId, status: 'BORRADOR', version } }, select: { courseId: true },
  })
  if (!node) courseError('Lección no disponible. Actualiza el curso.', 409)
  const id = randomUUID()
  const path = materialPath(companyId, node.courseId, id, name)
  await mkdir(dirname(path.absolute), { recursive: true })
  await writeFile(path.absolute, file.data, { flag: 'wx' })
  try {
    await db.$transaction([
      db.course.update({ where: { id: node.courseId, companyId, status: 'BORRADOR', version }, data: { version: { increment: 1 } } }),
      db.courseMaterial.create({ data: { id, nodeId, name, path: path.relative, size: file.data.length } }),
    ])
    return { id: node.courseId }
  }
  catch (error) {
    await unlink(path.absolute).catch(() => {})
    courseConflict(error)
  }
})
