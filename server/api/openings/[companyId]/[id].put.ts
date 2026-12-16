import { openingContext, openingFields } from '../../../utils/openings'
import { organizationId } from '../../../utils/company'
import { stages } from '#shared/utils/openings'

export default defineEventHandler(async (event) => {
  const { companyId } = await openingContext(event)
  const id = organizationId(event)
  const body = await readBody(event)
  const data = await openingFields(body, companyId)
  if (typeof body.from !== 'string' || !Object.hasOwn(stages, body.from)) {
    throw createError({ statusCode: 400, message: 'Estado inicial inválido.' })
  }
  const result = await usePrisma().opening.updateMany({
    where: { id, branch: { companyId }, status: body.from, filled: { lte: data.vacancies } },
    data,
  })
  if (!result.count) throw createError({ statusCode: 409, message: 'Revisa el estado actual de la convocatoria.' })
  return { id }
})
