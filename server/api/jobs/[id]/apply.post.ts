import { receiveApplication } from '../../../utils/applications'

export default defineEventHandler(event => receiveApplication(event))
