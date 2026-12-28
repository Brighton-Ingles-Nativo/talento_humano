import { laborContext } from '../../../../../domains/rrhh/personal/policies/labor'
import { listLaborRecords } from '../../../../../domains/rrhh/personal/services/list-labor-records'

export default defineEventHandler(async event => listLaborRecords(await laborContext(event)))
