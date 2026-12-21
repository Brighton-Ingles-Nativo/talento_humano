import type { H3Event } from 'h3'
import { randomUUID } from 'node:crypto'
import { rmdir, unlink } from 'node:fs/promises'
import { dirname } from 'node:path'
import { readResume, resumeFile, storeResume } from './resume-storage'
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
  return registerApplication(event, openingId, {
    staff, applicant, resume: file.data, authorized: fields.talentConsent === 'yes',
  })
}

type Staff = { companyId: string, userId: string }
type ApplicationInput =
  | { staff?: Staff, applicant: NonNullable<ReturnType<typeof parseApplicant>>, resume: Buffer, authorized: boolean }
  | { staff: Staff, sourceId: string }

export async function registerApplication(event: H3Event, openingId: string, input: ApplicationInput) {
  const { staff } = input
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
      let candidateId: string
      let fullName: string
      let phone: string
      let resume: Buffer
      let source: string
      let note: string
      if ('sourceId' in input) {
        const original = await tx.application.findFirst({
          where: { id: input.sourceId, ...applicationScope(companyId), talentAuthorizedAt: { not: null } },
          select: { id: true, candidateId: true, fullName: true, phone: true, resumePath: true },
        })
        if (!original) throw createError({ statusCode: 404, message: 'El perfil no está disponible en el banco de talentos.' })
        candidateId = original.candidateId
        fullName = original.fullName
        phone = original.phone
        source = 'Banco de talentos'
        note = 'Postulación registrada desde el banco de talentos.'
        resume = await readResume(companyId, original.id, original.resumePath).catch(() => {
          throw createError({ statusCode: 422, message: 'No se pudo recuperar el CV original.' })
        })
      }
      else {
        const { email } = input.applicant
        const candidate = await tx.candidate.upsert({
          where: { companyId_email: { companyId, email } },
          create: { companyId, email }, update: { email }, select: { id: true },
        })
        candidateId = candidate.id
        fullName = input.applicant.fullName
        phone = input.applicant.phone
        resume = input.resume
        source = staff ? 'Registro manual' : 'Portal'
        note = input.authorized ? 'Registro manual con autorización para el banco de talentos.' : 'Registro manual'
      }
      const storedPath = await storeResume(companyId, id, resume)
      storedFile = resumeFile(companyId, id, storedPath)
      await tx.application.create({
        data: {
          openingId, candidateId, fullName, phone, source,
          talentAuthorizedAt: 'authorized' in input && input.authorized ? new Date() : null,
          id, resumePath: storedPath,
          history: staff ? { create: { status: 'RECIBIDA', note, authorId: staff.userId } } : undefined,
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
