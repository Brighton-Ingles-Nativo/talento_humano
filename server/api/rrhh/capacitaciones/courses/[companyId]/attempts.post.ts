import { hrContext } from '../../../../../domains/rrhh/context'
import { submitAttempt } from '../../../../../domains/rrhh/capacitaciones/services/submit-attempt'

export default defineEventHandler(async (event) => {
  const context = await hrContext(event)
  return submitAttempt(context, await readBody(event))
})
