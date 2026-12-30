import { savePayment } from '../../../domains/contabilidad/pagos/services/save'
import { writeOperation } from '../../../core/operation'

export default defineEventHandler(event => writeOperation(() => savePayment(event)))
