import type { H3Event } from 'h3'
import { createError, getHeader } from 'h3'
import sharp from 'sharp'

const MAX_BYTES = 2 * 1024 * 1024
const MAX_REQUEST_BYTES = MAX_BYTES + 64 * 1024

export async function readCompanyLogo(event: H3Event) {
  const fail = (message: string): never => { throw createError({ statusCode: 422, message }) }
  const contentType = getHeader(event, 'content-type') ?? ''
  if (!contentType.toLowerCase().startsWith('multipart/form-data;')) fail('Selecciona un logo para subir.')
  if (Number(getHeader(event, 'content-length') ?? 0) > MAX_REQUEST_BYTES) fail('El logo no debe superar 2 MB.')
  const chunks: Buffer[] = []
  let bytes = 0
  for await (const chunk of event.node.req.iterator({ destroyOnReturn: false })) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    bytes += buffer.length
    if (bytes > MAX_REQUEST_BYTES) {
      event.node.req.resume()
      fail('El logo no debe superar 2 MB.')
    }
    chunks.push(buffer)
  }
  let form: FormData
  try { form = await new Response(new Uint8Array(Buffer.concat(chunks)), { headers: { 'content-type': contentType } }).formData() }
  catch { return fail('No se pudo leer el archivo. Selecciónalo nuevamente.') }
  const files = form.getAll('file')
  const file = files[0]
  if (files.length !== 1 || !file || typeof file === 'string' || !file.size) return fail('Selecciona un solo logo.')
  if (file.size > MAX_BYTES) fail('El logo no debe superar 2 MB.')
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) fail('Utiliza una imagen JPG, PNG o WebP.')
  const input = Buffer.from(await file.arrayBuffer())
  const mime = input.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? 'image/png'
    : input[0] === 255 && input[1] === 216 && input[2] === 255 ? 'image/jpeg'
      : input.toString('ascii', 0, 4) === 'RIFF' && input.toString('ascii', 8, 12) === 'WEBP' ? 'image/webp' : null
  if (mime !== file.type) fail('El archivo no contiene una imagen válida.')
  try {
    return await sharp(input, { limitInputPixels: 16_000_000, failOn: 'warning' })
      .rotate().resize(512, 512, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 85 }).toBuffer()
  }
  catch { return fail('La imagen está dañada o supera los 16 megapíxeles. Elige otra imagen.') }
}
