import { registerAccount } from '../../../core/auth/register-account'

export default defineEventHandler(async (event) => {
  return registerAccount(() => readBody<unknown>(event))
})
