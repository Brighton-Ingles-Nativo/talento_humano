import { organizationId, requireCompanySession } from '../../../../../utils/company'

const normalize = (name: string) => name.trim().replace(/\s+/g, ' ').normalize('NFD').replace(/[\u0300-\u0308]/g, '').toLowerCase()

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  const companyId = organizationId(event)
  const branchId = organizationId(event, 'branchId')
  const { action, id, name: input } = await readBody(event) ?? {}
  const name = typeof input === 'string' ? input.trim().replace(/\s+/g, ' ').normalize('NFC') : ''
  if (!['create', 'rename', 'delete'].includes(action) || (action !== 'delete' && (!name || name === '*' || name.length > 120))) {
    throw createError({ statusCode: 400, message: 'Indica un nombre de área válido.' })
  }

  try {
    return await usePrisma().$transaction(async (tx) => {
      const rows = await tx.$queryRaw`SELECT id FROM branches WHERE id = ${branchId}::uuid AND company_id = ${companyId}::uuid FOR UPDATE` as { id: string }[]
      if (!rows.length) throw createError({ statusCode: 404, message: 'Sede no encontrada.' })
      const areas = await tx.branchArea.findMany({ where: { branchId } })
      const current = action === 'create' ? undefined : areas.find(a => a.id === id)
      if (action !== 'create' && !current) throw createError({ statusCode: 404, message: 'Área no encontrada.' })
      if (action === 'delete' && current) {
        const result = await tx.branchArea.deleteMany({
          where: { id: current.id, openings: { none: {} }, contracts: { none: {} }, defaults: { none: {} } },
        })
        if (!result.count) throw createError({ statusCode: 409, message: 'El área está vinculada a convocatorias, contratos u horarios.' })
        return result
      }
      if (areas.some(a => a.id !== current?.id && normalize(a.name) === normalize(name))) {
        throw createError({ statusCode: 409, message: 'Ya existe un área con ese nombre en esta sede.' })
      }
      return current
        ? tx.branchArea.update({ where: { id: current.id }, data: { name } })
        : tx.branchArea.create({ data: { branchId, name } })
    })
  }
  catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'P2003') {
      throw createError({ statusCode: 409, message: 'El área está vinculada a convocatorias, contratos u horarios.' })
    }
    throw error
  }
})
