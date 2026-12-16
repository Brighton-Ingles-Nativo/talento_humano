import { parseReview } from '#shared/utils/applications'
import { applicationScope } from '../../../../utils/applications'
import { openingContext } from '../../../../utils/openings'
import { organizationId } from '../../../../utils/company'

export default defineEventHandler(async (event) => {
  const { companyId, userId } = await openingContext(event)
  const id = organizationId(event)
  const body = await readBody(event)
  const review = parseReview(body ?? {})
  const from = parseReview({ status: body?.from })
  if (!review || !from || (review.status === from.status && !review.note)) throw createError({ statusCode: 400 })
  await usePrisma().$transaction(async (tx) => {
    const result = await tx.application.updateMany({
      where: { id, ...applicationScope(companyId), status: from.status }, data: { status: review.status },
    })
    if (!result.count) throw createError({ statusCode: 409, message: 'Actualiza la postulación antes de guardar.' })
    await tx.applicationEvent.create({ data: { applicationId: id, authorId: userId, ...review } })
  })
  return { success: true }
})
