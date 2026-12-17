import { applicationScope } from '../../../../utils/applications'
import { organizationId } from '../../../../utils/company'
import { openingContext } from '../../../../utils/openings'

export default defineEventHandler(async (event) => {
  const { companyId, userId } = await openingContext(event)
  const id = organizationId(event)
  const body = await readBody(event)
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
})
