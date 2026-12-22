import { removeAvatar } from '../../../core/auth/remove-avatar'

export default defineEventHandler(async (event) => {
  return removeAvatar(getHeader(event, 'authorization'))
})
