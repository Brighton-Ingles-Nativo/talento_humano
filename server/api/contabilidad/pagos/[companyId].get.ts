import { areaSession } from '../../../core/auth/area'
import { listSales } from '../../../domains/comercial/ventas/services/list'

export default defineEventHandler(async event => listSales(await areaSession(event, 'Contabilidad'), 'accounts'))
