import { usePrisma } from '../../../../utils/prisma'
import { applicationScope } from '../policies/application-scope'

export async function updateConsent(companyId: string, userId: string, id: string, body: Record<string, unknown>) {
  if (typeof body?.authorized !== 'boolean') throw createError({ statusCode: 400 })
  await usePrisma().$transaction(async (tx) => {
    const scope = applicationScope(companyId)
    const application = await tx.application.findFirst({
      where: { id, ...scope }, select: { candidateId: true, status: true },
    })
    if (!application) throw createError({ statusCode: 404 })
    const updated = await tx.application.updateMany({
      where: body.authorized
        ? { ...scope, id, talentAuthorizedAt: null }
        : { ...scope, candidateId: application.candidateId, talentAuthorizedAt: { not: null } },
      data: { talentAuthorizedAt: body.authorized ? new Date() : null },
    })
    if (!updated.count) throw createError({ statusCode: 409, message: 'La autorización ya cambió.' })
    await tx.applicationEvent.create({
      data: {
        authorId: userId, applicationId: id, status: application.status,
        note: body.authorized ? 'Se registró autorización para el banco de talentos.' : 'Se retiró la autorización para futuras postulaciones.',
      },
    })
  })
  return { success: true }
}
