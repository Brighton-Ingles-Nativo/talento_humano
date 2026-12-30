import { manageSale } from '../../../domains/comercial/ventas/services/manage'
import { writeOperation } from '../../../core/operation'

export default defineEventHandler(event => writeOperation(() => manageSale(event)))
