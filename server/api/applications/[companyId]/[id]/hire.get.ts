import { openingContext } from '../../../../utils/openings'
import { organizationId } from '../../../../utils/company'
import { applicationScope } from '../../../../utils/applications'

export default defineEventHandler(async (event) => {
  const { companyId } = await openingContext(event)
  const db = usePrisma()
  const application = await db.application.findFirst({
    where: { id: organizationId(event), ...applicationScope(companyId), status: 'SELECCIONADA' },
    select: { candidate: { select: { email: true } } },
  })
  if (!application) throw createError({ statusCode: 409, message: 'La postulación debe estar seleccionada.' })
  const account = await db.user.findUnique({
    where: { email: application.candidate.email },
    select: { id: true, name: true, active: true },
  })
  return { account }
})
