import { readFile } from 'node:fs/promises'
import { getUserByToken } from '../../utils/auth'
import { profilePhotoFilePath } from '../../utils/profile-photo'

export default defineEventHandler(async (event) => {
  const authorization = getHeader(event, 'authorization')
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : getCookie(event, 'talento_auth_token')
  const user = token ? await getUserByToken(token) : null
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Autenticación requerida' })

  const url = `/api/avatars/${getRouterParam(event, 'filename') || ''}`
  const filePath = profilePhotoFilePath(user.id, url)
  if (!filePath || user.pic_user !== url) throw createError({ statusCode: 404, statusMessage: 'Foto no encontrada' })
  let image: Buffer
  try {
    image = await readFile(filePath)
  }
  catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
      throw createError({ statusCode: 404, statusMessage: 'Foto no encontrada' })
    }
    throw error
  }
  setHeaders(event, { 'content-type': 'image/webp', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' })
  return image
})
