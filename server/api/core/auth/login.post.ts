import { getClientIPAddress } from '../../../core/auth/auth'
import { login } from '../../../core/auth/login'

export default defineEventHandler(async (event) => {
  return login(() => readBody<unknown>(event), getClientIPAddress(event), getHeader(event, 'user-agent'))
})
