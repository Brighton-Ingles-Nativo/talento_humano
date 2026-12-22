import { logout } from '../../../core/auth/logout'

export default defineEventHandler(async (event) => {
  return logout(getHeader(event, 'authorization'))
})
