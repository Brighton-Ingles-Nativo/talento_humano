import { unlink } from 'node:fs/promises'
import { childKinds } from '#shared/utils/courses'
import { courseContext, courseText, courseError, courseConflict, materialPath } from '../../../utils/courses'

export default defineEventHandler(async (event) => {
  const { companyId, active } = await courseContext(event)
  const input = await readBody(event)
  const action = input?.action
  const fields = () => ({
    title: courseText(input.title, 180), category: courseText(input.category, 80),
    description: courseText(input.description, 3000, true),
  })
  let removed = ''
  try {
    const db = usePrisma()
    if (action === 'create') return await db.course.create({ data: { companyId, ...fields() }, select: { id: true } })
    if (typeof input?.id !== 'string' || !/^[a-f0-9-]{36}$/i.test(input.id) || !Number.isInteger(input.version)) courseError('Curso inválido.')
    const result = await db.$transaction(async (tx) => {
      const c = await tx.course.findFirst({
        where: { id: input.id, companyId }, include: {
          nodes: { include: { materials: true }, orderBy: { position: 'asc' } }, _count: { select: { enrollments: true } },
        },
      })
      if (!c) courseError('Curso no disponible.', 404)
      if (c.version !== input.version) courseError('Actualiza el curso antes de continuar.', 409)
      const id = c.id
      const draft = c.status === 'BORRADOR'
      if (action === 'delete') {
        if (await tx.academicExam.count({ where: { courseId: id } })) courseError('El curso tiene evaluaciones vinculadas.', 409)
        if (!draft || c._count.enrollments || c.nodes.some(n => n.materials.length)) courseError('Solo puedes eliminar borradores sin asignaciones ni archivos.', 409)
        return tx.course.delete({ where: { id, version: c.version }, select: { id: true } })
      }
      await tx.course.update({ where: { id, version: c.version }, data: { version: { increment: 1 } } })
      if (action === 'status') {
        const status = input.status
        if (!(draft ? ['PUBLICADO', 'ARCHIVADO'] : c.status === 'PUBLICADO' ? ['BORRADOR', 'ARCHIVADO'] : ['BORRADOR']).includes(status)) {
          courseError('Cambio de estado inválido.')
        }
        if (status === 'PUBLICADO') {
          if (!await tx.academicExam.count({ where: { courseId: id, enabled: true, required: true } })) courseError('Activa un examen obligatorio en Evaluaciones antes de publicar el curso.')
          if (!c.nodes.some(n => n.kind === 'LECCION')) courseError('Agrega al menos una lección.')
          const empty = c.nodes.find(n => n.kind === 'LECCION' ? !n.content && !n.materials.length : !c.nodes.some(child => child.parentId === n.id))
          if (empty) courseError('Completa el contenido de «' + empty.title + '» antes de publicar.')
        }
        await tx.course.update({ where: { id }, data: { status } })
      }
      else if (action === 'assign' || action === 'unassign') {
        const ids = input.employees
        if (!Array.isArray(ids) || !ids.length || ids.some(x => typeof x !== 'string' || !/^[a-f0-9-]{36}$/i.test(x))) courseError('Selecciona trabajadores.')
        if (action === 'assign') {
          if (c.status !== 'PUBLICADO') courseError('Publica el curso antes de asignarlo.', 409)
          const found = await tx.employee.findMany({
            where: { companyId, id: { in: ids }, contracts: { some: active } }, select: { id: true },
          })
          if (found.length !== new Set(ids).size) courseError('Revisa la empresa y vigencia de los contratos.')
          await tx.courseEnrollment.createMany({ data: found.map(w => ({ courseId: id, employeeId: w.id })), skipDuplicates: true })
        }
        else await tx.courseEnrollment.deleteMany({ where: { courseId: id, employeeId: { in: ids } } })
      }
      else {
        if (!draft) courseError('Pasa el curso a borrador para editarlo.', 409)
        const node = c.nodes.find(n => n.id === input.nodeId)
        if (action === 'edit') await tx.course.update({ where: { id }, data: fields() })
        else if (action === 'addNode') {
          const parent = c.nodes.find(n => n.id === input.parentId)
          if ((input.parentId && !parent) || !childKinds(parent?.kind).includes(input.kind)) courseError('Nivel de contenido inválido.')
          const parentId = parent?.id ?? null
          const siblings = c.nodes.filter(n => n.parentId === parentId)
          await tx.courseNode.create({ data: {
            courseId: id, parentId, kind: input.kind, title: courseText(input.title, 180),
            content: courseText(input.content, 30000, true), position: (siblings.at(-1)?.position ?? 0) + 1,
          } })
        }
        else if (!node) courseError('Contenido no disponible.', 404)
        else if (action === 'editNode') {
          await tx.courseNode.update({ where: { id: node.id }, data: { title: courseText(input.title, 180), content: courseText(input.content, 30000, true) } })
        }
        else if (action === 'move') {
          const siblings = c.nodes.filter(n => n.parentId === node.parentId)
          const other = siblings[siblings.indexOf(node) + Number(input.direction)]
          if (!other || ![-1, 1].includes(input.direction)) courseError('Posición inválida.')
          await tx.courseNode.update({ where: { id: node.id }, data: { position: other.position } })
          await tx.courseNode.update({ where: { id: other.id }, data: { position: node.position } })
        }
        else if (action === 'removeNode') {
          if (await tx.academicExam.count({ where: { nodeId: node.id } })) courseError('Este contenido tiene evaluaciones vinculadas.', 409)
          if (node.materials.length || c.nodes.some(n => n.parentId === node.id)) courseError('Primero retira los materiales y contenidos de esta sección.', 409)
          await tx.courseNode.delete({ where: { id: node.id } })
        }
        else if (action === 'removeFile') {
          const file = node.materials.find(f => f.id === input.fileId)
          if (!file) courseError('Archivo no disponible.', 404)
          removed = materialPath(companyId, id, file.id, file.name).absolute
          await tx.courseMaterial.delete({ where: { id: file.id } })
        }
        else courseError('Acción no disponible.')
      }
      return { id }
    }, { isolationLevel: 'Serializable' })
    if (removed) await unlink(removed).catch((error) => {
      if (error.code !== 'ENOENT') console.error('Error al retirar el material del curso', error)
    })
    return result
  }
  catch (error) { courseConflict(error) }
})
