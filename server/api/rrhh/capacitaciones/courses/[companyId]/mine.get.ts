import { hrContext } from '../../../../../domains/rrhh/context'
import { myCourses } from '../../../../../domains/rrhh/capacitaciones/services/my-courses'

export default defineEventHandler(async (event) => {
  const context = await hrContext(event)
  return myCourses(context)
})
