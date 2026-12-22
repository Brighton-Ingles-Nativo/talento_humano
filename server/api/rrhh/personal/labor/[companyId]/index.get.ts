import { laborContext } from '../../../../../domains/rrhh/personal/policies/labor'
import { getLaborRecords } from '../../../../../domains/rrhh/personal/services/get-labor-records'

export default defineEventHandler(async (event) => {
  const context = await laborContext(event)
  return getLaborRecords(context, getQuery(event))
})
