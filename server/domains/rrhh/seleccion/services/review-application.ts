import { usePrisma } from '../../../../utils/prisma'
import { parseReview } from '#shared/utils/applications'
import { applicationScope } from '../policies/application-scope'

export async function reviewApplication(companyId: string, userId: string, id: string, body: Record<string, unknown>) {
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
}
