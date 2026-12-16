import type { H3Event } from 'h3'
import { randomUUID } from 'node:crypto'
import { rmdir, unlink } from 'node:fs/promises'
import { dirname } from 'node:path'
import { resumeFile, storeResume } from './resume-storage'
import { parseApplicant, resumeLimit } from '#shared/utils/applications'
import { organizationId } from './company'

export const publishedOpening = { status: 'PUBLICADA', branch: { active: true, company: { active: true } } } as const

export function applicationScope(companyId: string) {
  return { candidate: { companyId }, opening: { branch: { companyId } } }
}

export async function receiveApplication(event: H3Event, staff?: { companyId: string, userId: string }) {
  const openingId = organizationId(event)
  const size = Number(getHeader(event, 'content-length'))
  if (!Number.isSafeInteger(size) || size <= 0 || size > resumeLimit + 16384) {
    throw createError({ statusCode: 413, message: 'El CV debe pesar como máximo 5 MB.' })
  }
  const parts = await readMultipartFormData(event) ?? []
  const fields = Object.fromEntries(parts.filter(p => p.name && !p.filename).map(p => [p.name, p.data.toString('utf8')]))
  const applicant = parseApplicant(fields)
  const file = parts.find(p => p.name === 'resume')
  if (!applicant || (!staff && fields.consent !== 'yes')) throw createError({ statusCode: 400, message: 'Revisa los datos de contacto y la autorización.' })
  if (!file || file.type !== 'application/pdf' || file.data.length > resumeLimit
    || !file.data.subarray(0, 5).equals(Buffer.from('%PDF-')) || !file.data.subarray(-1024).includes('%%EOF')) {
    throw createError({ statusCode: 400, message: 'Adjunta un CV en PDF de hasta 5 MB.' })
  }
  const { email, fullName, phone } = applicant
  const id = randomUUID()
  let storedFile: string | undefined
  try {
    await usePrisma().$transaction(async (tx) => {
      const opening = await tx.opening.findFirst({
        where: { id: openingId, ...publishedOpening, branch: { ...publishedOpening.branch, companyId: staff?.companyId } },
        select: { branch: { select: { companyId: true } } },
      })
      if (!opening) throw createError({ statusCode: 404, message: 'La convocatoria ya no recibe postulaciones.' })
      const companyId = opening.branch.companyId
      const candidate = await tx.candidate.upsert({
        where: { companyId_email: { companyId, email } },
        create: { companyId, email }, update: { email }, select: { id: true },
      })
      const storedPath = await storeResume(companyId, id, file.data)
      storedFile = resumeFile(companyId, id, storedPath)
      await tx.application.create({
        data: {
          openingId, candidateId: candidate.id, fullName, phone, source: staff ? 'Registro manual' : 'Portal',
          id, resumePath: storedPath,
          history: staff ? { create: { status: 'RECIBIDA', note: 'Registro manual', authorId: staff.userId } } : undefined,
        },
        select: { id: true },
      })
    }, { isolationLevel: 'Serializable' })
  }
  catch (error) {
    if (storedFile) {
      // A connection failure during commit can leave the outcome unknown.
      const saved = await usePrisma().application.findUnique({ where: { id }, select: { id: true } })
      if (!saved) {
        await unlink(storedFile)
        await rmdir(dirname(storedFile)).catch(() => {})
      }
    }
    if (typeof error === 'object' && error && 'code' in error) {
      if (error.code === 'P2002') throw createError({ statusCode: 409, message: 'Ya existe una postulación con ese correo para esta convocatoria.' })
      if (error.code === 'P2034') throw createError({ statusCode: 409, message: 'La convocatoria cambió. Vuelve a intentarlo.' })
    }
    throw error
  }
  setResponseStatus(event, 201)
  return { success: true }
}
