import { receiveApplication } from '../../../../utils/applications'
import { openingContext } from '../../../../utils/openings'

export default defineEventHandler(async event => receiveApplication(event, await openingContext(event)))
