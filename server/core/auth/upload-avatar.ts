import type { AuthResponse } from '#shared/types/auth'
import { getUserByToken } from './auth'
import { serializeAuthUser } from '../users/auth-user'
import type { readProfilePhoto } from '../storage/profile-photo'
import { ProfilePhotoError, saveProfilePhoto } from '../storage/profile-photo'

export async function uploadAvatar(authorization: string | undefined, readPhoto: () => ReturnType<typeof readProfilePhoto>): Promise<AuthResponse> {
  try {
    if (!authorization?.startsWith('Bearer ')) return { success: false, message: 'Token de autorización requerido' }
    const user = await getUserByToken(authorization.slice(7))
    if (!user) return { success: false, message: 'Token inválido o expirado' }

    const updated = await saveProfilePhoto(user.id, await readPhoto())
    return { success: true, message: 'Foto de perfil actualizada', user: serializeAuthUser(updated) }
  }
  catch (error) {
    if (error instanceof ProfilePhotoError) return { success: false, message: error.message }
    console.error('Error actualizando foto de perfil:', error)
    return { success: false, message: 'No se pudo guardar la foto. Inténtalo de nuevo.' }
  }
}
