import { openingContext, openingFields } from '../../../utils/openings'

export default defineEventHandler(async (event) => {
  const { companyId, userId } = await openingContext(event)
  const data = await openingFields(await readBody(event), companyId)
  setResponseStatus(event, 201)
  return usePrisma().opening.create({ data: { ...data, creatorId: userId }, select: { id: true } })
})
