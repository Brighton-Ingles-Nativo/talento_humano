import type { H3Event } from 'h3'
import type { Prisma } from '../../generated/prisma/client'
import { randomUUID } from 'node:crypto'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { profileDirectory } from './uploads'
import { isProfilePhotoMimeType, PROFILE_PHOTO_MAX_BYTES } from '#shared/constants/profile-photo'
import { getHeader } from 'h3'
import sharp from 'sharp'
import { authUserSelect } from '../users/auth-user'
import { usePrisma } from '../../utils/prisma'

const PHOTO_PATH = /^\/api\/(?:core\/storage\/)?avatars\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp)$/i
const MAX_REQUEST_BYTES = PROFILE_PHOTO_MAX_BYTES + 64 * 1024
const MAX_IMAGE_PIXELS = 16_000_000

export class ProfilePhotoError extends Error {}

export function profilePhotoFilePath(userId: string, url: string) {
  const filename = PHOTO_PATH.exec(url)?.[1]
  return filename ? join(profileDirectory(userId), filename) : null
}

async function removeStoredPhoto(userId: string, url: string | null | undefined) {
  const filePath = url ? profilePhotoFilePath(userId, url) : null
  if (filePath) await rm(filePath, { force: true })
}

export async function persistUserProfile(userId: string, data: Prisma.UserUpdateInput) {
  const prisma = usePrisma()
  if (data.picture === undefined) {
    return prisma.user.update({ where: { id: userId }, data, select: authUserSelect })
  }

  // La lectura de la foto anterior y su reemplazo deben ser una sola operación.
  const [previous, user] = await prisma.$transaction([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { picture: true } }),
    prisma.user.update({ where: { id: userId }, data, select: authUserSelect }),
  ], { isolationLevel: 'Serializable' })
  if (previous.picture !== user.picture) {
    await removeStoredPhoto(userId, previous.picture).catch(error => console.error('Error eliminando foto anterior:', error))
  }
  return user
}

export async function readProfilePhoto(event: H3Event) {
  const contentType = getHeader(event, 'content-type') || ''
  if (!contentType.toLowerCase().startsWith('multipart/form-data;')) {
    throw new ProfilePhotoError('Selecciona una foto para subir')
  }
  const contentLength = Number(getHeader(event, 'content-length') || 0)
  if (contentLength > MAX_REQUEST_BYTES) throw new ProfilePhotoError('La foto no debe superar 2 MB')

  // Se limita el cuerpo antes de que el parser multipart lo mantenga en memoria.
  const chunks: Buffer[] = []
  let bytes = 0
  for await (const chunk of event.node.req.iterator({ destroyOnReturn: false })) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    bytes += buffer.length
    if (bytes > MAX_REQUEST_BYTES) {
      event.node.req.resume()
      throw new ProfilePhotoError('La foto no debe superar 2 MB')
    }
    chunks.push(buffer)
  }

  let form: FormData
  try {
    form = await new Response(new Uint8Array(Buffer.concat(chunks)), {
      headers: { 'content-type': contentType },
    }).formData()
  }
  catch {
    throw new ProfilePhotoError('No se pudo leer la foto seleccionada')
  }
  const files = form.getAll('file')
  const file = files[0]
  if (files.length !== 1 || !file || typeof file === 'string' || file.size === 0) {
    throw new ProfilePhotoError('Selecciona una sola foto para subir')
  }
  if (file.size > PROFILE_PHOTO_MAX_BYTES) throw new ProfilePhotoError('La foto no debe superar 2 MB')
  if (!isProfilePhotoMimeType(file.type)) throw new ProfilePhotoError('Utiliza una imagen JPG, PNG o WebP')

  const input = Buffer.from(await file.arrayBuffer())
  const mimeType = input.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    ? 'image/png'
    : input[0] === 255 && input[1] === 216 && input[2] === 255
      ? 'image/jpeg'
      : input.toString('ascii', 0, 4) === 'RIFF' && input.toString('ascii', 8, 12) === 'WEBP'
        ? 'image/webp'
        : null
  if (mimeType !== file.type) throw new ProfilePhotoError('El contenido del archivo no corresponde a una imagen válida')

  try {
    return await sharp(input, { limitInputPixels: MAX_IMAGE_PIXELS, failOn: 'warning' })
      .rotate()
      .resize(512, 512, { fit: 'cover', withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer()
  }
  catch {
    throw new ProfilePhotoError('La imagen está dañada o supera los 16 megapíxeles. Elige otra foto.')
  }
}

export async function saveProfilePhoto(userId: string, image: Buffer) {
  const url = `/api/core/storage/avatars/${randomUUID()}.webp`
  const directory = profileDirectory(userId)
  await mkdir(directory, { recursive: true, mode: 0o700 })
  await writeFile(profilePhotoFilePath(userId, url)!, image, { flag: 'wx', mode: 0o600 })
  try {
    return await persistUserProfile(userId, { picture: url })
  }
  catch (error) {
    await removeStoredPhoto(userId, url).catch(cleanupError => console.error('Error limpiando foto no guardada:', cleanupError))
    throw error
  }
}
