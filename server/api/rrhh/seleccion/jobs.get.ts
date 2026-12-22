import { publicJobs } from '../../../domains/rrhh/seleccion/services/public-jobs'

export default defineEventHandler(async () => {
  return publicJobs()
})
