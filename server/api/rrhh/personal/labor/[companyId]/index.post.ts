import { laborContext } from '../../../../../domains/rrhh/personal/policies/labor'
import { saveLaborRecord } from '../../../../../domains/rrhh/personal/services/save-labor-record'

export default defineEventHandler(async (event) => {
  const context = await laborContext(event)
  return saveLaborRecord(context, await readMultipartFormData(event))
})
