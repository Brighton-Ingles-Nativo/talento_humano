import { hrContext } from '../../../../../domains/rrhh/context'
import { saveProgress } from '../../../../../domains/rrhh/capacitaciones/services/save-progress'

export default defineEventHandler(async (event) => {
  const context = await hrContext(event)
  return saveProgress(context, await readBody(event))
})
