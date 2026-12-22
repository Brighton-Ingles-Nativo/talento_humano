import { usePrisma } from '../../../../utils/prisma'
import { hrError } from '../../validation'
import { materialPath } from './courses'

export async function getMaterial(companyId: string, id: string) {
  const file = await usePrisma().courseMaterial.findFirst({
    where: { id, node: { course: { companyId } } }, include: { node: { select: { courseId: true } } },
  })
  if (!file) hrError('Material no disponible.', 404)
  const path = materialPath(companyId, file.node.courseId, id, file.name)
  if (path.relative !== file.path) hrError('Ruta no disponible.', 404)
  return { file, path }
}
