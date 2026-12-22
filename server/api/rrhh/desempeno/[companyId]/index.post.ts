import { hrContext } from '../../../../domains/rrhh/context'
import { saveReview } from '../../../../domains/rrhh/desempeno/services/save-review'

export default defineEventHandler(async (event) => {
  const context = await hrContext(event)
  return saveReview(context, await readBody(event))
})
