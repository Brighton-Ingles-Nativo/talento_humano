import { updateProfile } from '../../../core/users/update-profile'

export default defineEventHandler(async (event) => {
  return updateProfile(getHeader(event, 'authorization'), () => readBody<unknown>(event))
})
