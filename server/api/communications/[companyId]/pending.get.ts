import { organizationId, requireCompanySession } from '../../../utils/company'

export default defineEventHandler(async (event) => {
  const { id: userId } = await requireCompanySession(event)
  const companyId = organizationId(event, 'companyId')
  const now = new Date()
  const count = (kind: string) => usePrisma().delivery.count({
    where: {
      done: false, employee: { companyId, userId },
      publication: { companyId, kind, start: { lte: now }, OR: [{ end: null }, { end: { gt: now } }] },
    },
  })
  const [survey, notice] = await Promise.all([count('survey'), count('notice')])
  return { companyId, survey, notice }
})
