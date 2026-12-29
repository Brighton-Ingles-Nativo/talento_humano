import { laborContext } from '../../../../../domains/rrhh/personal/policies/labor'
import { listPayslips } from '../../../../../domains/rrhh/planillas/services/list-payslips'

export default defineEventHandler(async (event) => {
  const context = await laborContext(event)
  return listPayslips(context, getQuery(event).period)
})
