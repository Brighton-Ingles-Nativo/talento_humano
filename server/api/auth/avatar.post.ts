import type { AuthResponse } from '#shared/types/auth'
import { getUserByToken } from '../../utils/auth'
import { serializeAuthUser } from '../../utils/auth-user'
import { ProfilePhotoError, readProfilePhoto, saveProfilePhoto } from '../../utils/profile-photo'

export default defineEventHandler(async (event): Promise<AuthResponse> => {
  try {
    const authorization = getHeader(event, 'authorization')
    if (!authorization?.startsWith('Bearer ')) return { success: false, message: 'Token de autorización requerido' }
    const user = await getUserByToken(authorization.slice(7))
    if (!user) return { success: false, message: 'Token inválido o expirado' }

    const updated = await saveProfilePhoto(user.id, await readProfilePhoto(event))
    return { success: true, message: 'Foto de perfil actualizada', user: serializeAuthUser(updated) }
  }
  catch (error) {
    if (error instanceof ProfilePhotoError) return { success: false, message: error.message }
    console.error('Error actualizando foto de perfil:', error)
    return { success: false, message: 'No se pudo guardar la foto. Inténtalo de nuevo.' }
  }
})
