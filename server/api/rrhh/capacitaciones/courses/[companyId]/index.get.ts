import { hrContext } from '../../../../../domains/rrhh/context'
import { listCourses } from '../../../../../domains/rrhh/capacitaciones/services/list-courses'

export default defineEventHandler(async (event) => {
  const context = await hrContext(event)
  return listCourses(context)
})
