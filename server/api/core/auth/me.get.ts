import { sessionUser } from '../../../core/auth/session-user'

export default defineEventHandler(async (event) => {
  return sessionUser(getHeader(event, 'authorization'))
})
