import { hrContext } from '../../../../domains/rrhh/context'
import { listReviews } from '../../../../domains/rrhh/desempeno/services/list-reviews'

export default defineEventHandler(async (event) => {
  const context = await hrContext(event)
  return listReviews(context)
})
