import { getQuery, readMultipartFormData, sendStream, setHeader, type H3Event } from 'h3'
import { areaSession, rejectOperation } from '../../../../core/auth/area'
import { uuid } from '../../../../core/fields'
import { usePrisma } from '../../../../utils/prisma'
import { saveLaborRecord } from '../../../rrhh/personal/services/save-labor-record'
import { getDocument } from '../../../rrhh/personal/services/get-document'

async function context(event: H3Event) {
  const { user, companyId } = await areaSession(event, 'Legal')
  return { user, companyId, manager: true, employeeId: undefined }
}

export async function laborList(event: H3Event) {
  const { companyId } = await areaSession(event, 'Legal')
  return usePrisma().employmentContract.findMany({
    where: { employee: { companyId }, branch: { companyId } },
    orderBy: { startDate: 'desc' },
    select: {
      id: true, area: true, position: true, contractType: true, startDate: true, endDate: true,
      employee: { select: { fullName: true, dni: true } }, branch: { select: { name: true } },
      documents: { where: { kind: 'CONTRATO' }, orderBy: { createdAt: 'desc' },
        select: { id: true, title: true, createdAt: true, signedAt: true } },
    },
  })
}

export async function laborUpload(event: H3Event) {
  const ctx = await context(event)
  const parts = await readMultipartFormData(event)
  if (!parts || parts.some(p => !['contract','title','file'].includes(p.name ?? ''))) rejectOperation('Solo se permite publicar contratos laborales.')
  await saveLaborRecord(ctx, [{ name: 'action', data: Buffer.from('contract') }, ...parts])
  return { ok: true }
}

export async function laborDownload(event: H3Event) {
  const ctx = await context(event)
  const query = getQuery(event)
  const id = uuid(query.id)
  const doc = await usePrisma().laborDocument.findFirst({
    where: { id, kind: 'CONTRATO', contract: { employee: { companyId: ctx.companyId }, branch: { companyId: ctx.companyId } } },
    select: { id: true },
  })
  if (!doc) rejectOperation('Contrato no disponible.', 404)
  const file = await getDocument(ctx, id, { signed: query.signed, view: 'gestion' })
  setHeader(event, 'Content-Type', 'application/pdf')
  setHeader(event, 'Content-Disposition', 'attachment; filename="contrato.pdf"')
  return sendStream(event, file.createReadStream())
}
