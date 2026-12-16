import { previousStage, transitions } from '#shared/utils/openings'
import { openingContext } from '../../../utils/openings'
import { organizationId } from '../../../utils/company'

export default defineEventHandler(async (event) => {
  const { companyId, userId } = await openingContext(event)
  const id = organizationId(event)
  const body = await readBody(event)
  const status = body?.status
  const db = usePrisma()
  const branch = status === 'CERRADA' ? { companyId } : { companyId, active: true, company: { active: true } }
  const current = await db.opening.findFirst({ where: { id, branch }, select: { status: true, approvedAt: true, publishedAt: true, closedAt: true, filled: true, vacancies: true } })
  if (!current) throw createError({ statusCode: 404, message: 'Convocatoria o sede no disponible.' })
  const reopening = current.status === 'CERRADA' && status === previousStage(current)
  if (reopening && current.filled >= current.vacancies) throw createError({ statusCode: 409, message: 'Amplía las vacantes antes de reabrir.' })
  if (current.status !== body?.from || !(reopening || transitions[current.status].includes(status))) {
    throw createError({ statusCode: 409, message: 'Cambio de estado no permitido.' })
  }
  const now = new Date()
  const fields = reopening ? { closedAt: null }
    : status === 'APROBADA' ? { approvedAt: now, approverId: userId }
    : status === 'PUBLICADA' ? { publishedAt: now } : { closedAt: now }
  const result = await db.opening.updateMany({ where: { id, branch, ...current }, data: { status, ...fields } })
  if (!result.count) throw createError({ statusCode: 409, message: 'El estado ya cambió.' })
  return { status }
})
