import { changePassword } from '../../../core/auth/change-password'

export default defineEventHandler(async (event) => {
  return changePassword(getHeader(event, 'authorization'), () => readBody<unknown>(event))
})
