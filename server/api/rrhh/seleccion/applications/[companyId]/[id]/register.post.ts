import { receiveApplication } from '../../../../../../domains/rrhh/seleccion/services/applications'
import { openingContext } from '../../../../../../domains/rrhh/seleccion/services/openings'

export default defineEventHandler(async event => receiveApplication(event, await openingContext(event)))
