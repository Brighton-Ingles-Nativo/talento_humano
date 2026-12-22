import { hrContext } from '../../../../../domains/rrhh/context'
import { saveCourse } from '../../../../../domains/rrhh/capacitaciones/services/save-course'

export default defineEventHandler(async (event) => {
  const context = await hrContext(event)
  return saveCourse(context, await readBody(event))
})
