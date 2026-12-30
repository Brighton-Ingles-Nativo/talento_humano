import { addContact } from '../../../../domains/comercial/ventas/services/portfolio'
import { writeOperation } from '../../../../core/operation'

export default defineEventHandler(event => writeOperation(() => addContact(event)))
