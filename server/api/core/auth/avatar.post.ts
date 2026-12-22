import { readProfilePhoto } from '../../../core/storage/profile-photo'
import { uploadAvatar } from '../../../core/auth/upload-avatar'

export default defineEventHandler(async (event) => {
  return uploadAvatar(getHeader(event, 'authorization'), () => readProfilePhoto(event))
})
