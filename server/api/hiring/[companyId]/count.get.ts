import { applicationScope } from '../../../utils/applications'
import { openingContext } from '../../../utils/openings'

export default defineEventHandler(async (event) => {
  const { companyId } = await openingContext(event)
  const count = await usePrisma().application.count({
    where: { ...applicationScope(companyId), status: 'SELECCIONADA' },
  })
  return { companyId, count }
})
