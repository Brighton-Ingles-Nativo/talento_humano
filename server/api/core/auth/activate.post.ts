import { activateAccount } from '../../../core/auth/activate-account'

export default defineEventHandler(async (event) => {
  setHeader(event, 'cache-control', 'no-store')
  return activateAccount(await readBody(event))
})
