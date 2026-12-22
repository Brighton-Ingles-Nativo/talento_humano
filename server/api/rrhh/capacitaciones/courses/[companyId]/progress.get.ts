import { hrContext } from '../../../../../domains/rrhh/context'
import { getProgress } from '../../../../../domains/rrhh/capacitaciones/services/get-progress'

export default defineEventHandler(async (event) => {
  const context = await hrContext(event)
  return getProgress(context, getQuery(event))
})
