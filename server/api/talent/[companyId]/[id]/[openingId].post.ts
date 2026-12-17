import { registerApplication } from '../../../../utils/applications'
import { organizationId } from '../../../../utils/company'
import { openingContext } from '../../../../utils/openings'

export default defineEventHandler(async (event) => {
  const staff = await openingContext(event)
  return registerApplication(event, organizationId(event, 'openingId'), { staff, sourceId: organizationId(event) })
})
