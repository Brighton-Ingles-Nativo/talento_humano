export const PROFILE_PHOTO_MAX_BYTES = 2 * 1024 * 1024
export const PROFILE_PHOTO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

export function isProfilePhotoMimeType(value: string) {
  return PROFILE_PHOTO_MIME_TYPES.some(type => type === value)
}
