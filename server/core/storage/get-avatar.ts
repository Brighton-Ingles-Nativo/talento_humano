import { readFile } from 'node:fs/promises'
import { profilePhotoFilePath } from './profile-photo'

export async function getAvatar(userId: string, picture: string | null | undefined, url: string) {
  const filePath = profilePhotoFilePath(userId, url)
  if (!filePath || picture !== url) throw createError({ statusCode: 404, statusMessage: 'Foto no encontrada' })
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
  return image
}
