import type { H3Event } from 'h3'
import { parseOpening } from '#shared/utils/openings'
import { organizationId, requireCompanySession } from './company'

export async function openingContext(event: H3Event) {
  const user = await requireCompanySession(event)
  return { userId: user.id, companyId: organizationId(event, 'companyId') }
}

export async function openingFields(body: Record<string, unknown>, companyId: string) {
  const data = parseOpening(body ?? {})
  const id = body?.branchId
  if (!data || typeof id !== 'string' || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) {
    throw createError({ statusCode: 400, message: 'Revisa los datos de la convocatoria.' })
  }
  const db = usePrisma()
  const branch = await db.branch.findFirst({ where: { id, companyId, active: true, company: { active: true } }, select: { id: true } })
  if (!branch) throw createError({ statusCode: 400, message: 'Selecciona una sede activa de la empresa.' })
  const area = await db.branchArea.findUnique({
    where: { branchId_name: { branchId: id, name: data.area } }, select: { id: true },
  })
  if (!area) throw createError({ statusCode: 400, message: 'Selecciona un área de la sede.' })
  return { ...data, branchId: branch.id }
}
