import { usePrisma } from '../../../../utils/prisma'
import { openingFields } from '../validations/opening'
import { stages } from '#shared/utils/openings'

type EditOpeningInput = Record<string, unknown> & {
  from: keyof typeof stages
}

export async function editOpening(companyId: string, id: string, body: EditOpeningInput) {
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
}
