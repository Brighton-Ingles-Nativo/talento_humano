import { saveContract } from '../../../domains/legal/contratos/services/save'
import { writeOperation } from '../../../core/operation'

export default defineEventHandler(event => writeOperation(() => saveContract(event)))
