import type { SaveCourseInput } from '../types/inputs'
import { usePrisma } from '../../../../utils/prisma'
import type { hrContext } from '../../context'
import { validId, hrText, hrError } from '../../validation'
import { unlink } from 'node:fs/promises'
import { childKinds, courseStates } from '#shared/utils/courses'
import { courseConflict, materialPath } from './courses'

export async function saveCourse(context: Awaited<ReturnType<typeof hrContext>>, input: SaveCourseInput) {
  const { companyId, active } = context
  const action = input?.action
  const fields = () => ({
    title: hrText(input.title, 180), category: hrText(input.category, 80),
    description: hrText(input.description, 3000, true),
  })
  let removed = ''
  try {
    const db = usePrisma()
    if (action !== 'create' && (typeof input?.id !== 'string' || !/^[a-f0-9-]{36}$/i.test(input.id) || !Number.isInteger(input.version))) hrError('Curso inválido.')
    const result = await db.$transaction(async (tx) => {
      const idsInput = input.areaIds ?? (input.areaId === undefined ? undefined : input.areaId === null ? [] : [input.areaId])
      if (idsInput !== undefined && !Array.isArray(idsInput)) hrError('Selecciona áreas válidas.')
      const areaIds = idsInput === undefined ? undefined : [...new Set<string>(idsInput.map(validId))]
      if (areaIds?.length && await tx.branchArea.count({
        where: { id: { in: areaIds }, branch: { companyId, active: true } },
      }) !== areaIds.length) hrError('Selecciona áreas de sedes activas de esta empresa.')
      const areas = areaIds?.map(id => ({ id }))
      if (action === 'create') return tx.course.create({ data: { companyId, areas: { connect: areas }, ...fields() }, select: { id: true } })
      const c = await tx.course.findFirst({
        where: { id: input.id, companyId }, include: {
          areas: { select: { id: true } },
          nodes: { include: { materials: true }, orderBy: { position: 'asc' } }, _count: { select: { enrollments: true } },
        },
      })
      if (!c) hrError('Curso no disponible.', 404)
      if (c.version !== input.version) hrError('Actualiza el curso antes de continuar.', 409)
      const id = c.id
      const currentAreas = c.areas.map(a => a.id)
      const draft = c.status === 'BORRADOR'
      if (action === 'delete') {
        if (await tx.academicExam.count({ where: { courseId: id } })) hrError('El curso tiene evaluaciones vinculadas.', 409)
        if (!draft || c._count.enrollments || c.nodes.some(n => n.materials.length)) hrError('Solo puedes eliminar borradores sin asignaciones ni archivos.', 409)
        return tx.course.delete({ where: { id, version: c.version }, select: { id: true } })
      }
      await tx.course.update({ where: { id, version: c.version }, data: { version: { increment: 1 } } })
      if (action === 'status') {
        const status = input.status
        if (typeof status !== 'string' || !Object.hasOwn(courseStates, status) || status === c.status) {
          hrError('Cambio de estado inválido.')
        }
        if (status === 'PUBLICADO') {
          if (!c.nodes.some(n => n.kind === 'LECCION')) hrError('Agrega al menos una lección.')
          const empty = c.nodes.find(n => n.kind === 'LECCION' ? !n.content && !n.materials.length : !c.nodes.some(child => child.parentId === n.id))
          if (empty) hrError('Completa el contenido de «' + empty.title + '» antes de publicar.')
          if (currentAreas.length) {
            const members = await tx.employee.findMany({
              where: { companyId, contracts: { some: {
                ...active, branchArea: { id: { in: currentAreas } }, branch: { companyId, active: true },
              } } },
              select: { id: true },
            })
            await tx.courseEnrollment.createMany({
              data: members.map(member => ({ courseId: id, employeeId: member.id, automatic: true })),
              skipDuplicates: true,
            })
          }
        }
        await tx.course.update({ where: { id }, data: { status } })
      }
      else if (action === 'assign' || action === 'unassign') {
        const ids = input.employees
        if (!Array.isArray(ids) || !ids.length || ids.some(x => typeof x !== 'string' || !/^[a-f0-9-]{36}$/i.test(x))) hrError('Selecciona trabajadores.')
        if (action === 'assign') {
          if (c.status !== 'PUBLICADO') hrError('Publica el curso antes de asignarlo.', 409)
          const found = await tx.employee.findMany({
            where: { companyId, id: { in: ids }, contracts: { some: active } },
            select: { contracts: { where: active, orderBy: { startDate: 'desc' }, take: 1, select: { branchArea: { select: { id: true } } } }, id: true },
          })
          if (found.length !== new Set(ids).size) hrError('Revisa la empresa y vigencia de los contratos.')
          if (currentAreas.length && found.some(w => !currentAreas.includes(w.contracts[0]!.branchArea.id))) hrError('Solo puedes asignar trabajadores de las áreas del curso.')
          await tx.courseEnrollment.createMany({ data: found.map(w => ({ courseId: id, employeeId: w.id })), skipDuplicates: true })
        }
        else await tx.courseEnrollment.deleteMany({ where: { courseId: id, automatic: false, employeeId: { in: ids } } })
      }
      else {
        if (!draft) hrError('Pasa el curso a borrador para editarlo.', 409)
        const node = c.nodes.find(n => n.id === input.nodeId)
        if (action === 'edit') {
          if (areaIds && currentAreas.some(area => !areaIds.includes(area))) {
            await tx.courseEnrollment.deleteMany({ where: {
              courseId: id, automatic: true,
              employee: { contracts: { none: { ...active, branchArea: { id: { in: areaIds } } } } },
            } })
          }
          await tx.course.update({ where: { id }, data: { ...fields(), areas: { set: areas } } })
        }
        else if (action === 'addNode') {
          const parent = c.nodes.find(n => n.id === input.parentId)
          if ((input.parentId && !parent) || !childKinds(parent?.kind).includes(input.kind)) hrError('Nivel de contenido inválido.')
          const parentId = parent?.id ?? null
          const siblings = c.nodes.filter(n => n.parentId === parentId)
          await tx.courseNode.create({ data: {
            courseId: id, parentId, kind: input.kind, title: hrText(input.title, 180),
            content: hrText(input.content, 30000, true), position: (siblings.at(-1)?.position ?? 0) + 1,
          } })
        }
        else if (!node) hrError('Contenido no disponible.', 404)
        else if (action === 'editNode') {
          await tx.courseNode.update({ where: { id: node.id }, data: { title: hrText(input.title, 180), content: hrText(input.content, 30000, true) } })
        }
        else if (action === 'move') {
          const siblings = c.nodes.filter(n => n.parentId === node.parentId)
          const other = siblings[siblings.indexOf(node) + Number(input.direction)]
          if (!other || ![-1, 1].includes(input.direction)) hrError('Posición inválida.')
          await tx.courseNode.update({ where: { id: node.id }, data: { position: other.position } })
          await tx.courseNode.update({ where: { id: other.id }, data: { position: node.position } })
        }
        else if (action === 'removeNode') {
          if (await tx.academicExam.count({ where: { nodeId: node.id } })) hrError('Este contenido tiene evaluaciones vinculadas.', 409)
          if (node.materials.length || c.nodes.some(n => n.parentId === node.id)) hrError('Primero retira los materiales y contenidos de esta sección.', 409)
          await tx.courseNode.delete({ where: { id: node.id } })
        }
        else if (action === 'removeFile') {
          const file = node.materials.find(f => f.id === input.fileId)
          if (!file) hrError('Archivo no disponible.', 404)
          removed = materialPath(companyId, id, file.id, file.name).absolute
          await tx.courseMaterial.delete({ where: { id: file.id } })
        }
        else hrError('Acción no disponible.')
      }
      return { id }
    }, { isolationLevel: 'Serializable' })
    if (removed) await unlink(removed).catch((error) => {
      if (error.code !== 'ENOENT') console.error('Error al retirar el material del curso', error)
    })
    return result
  }
  catch (error) { courseConflict(error) }
}
