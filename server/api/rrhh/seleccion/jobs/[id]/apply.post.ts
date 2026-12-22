import { receiveApplication } from '../../../../../domains/rrhh/seleccion/services/applications'

export default defineEventHandler(event => receiveApplication(event))
