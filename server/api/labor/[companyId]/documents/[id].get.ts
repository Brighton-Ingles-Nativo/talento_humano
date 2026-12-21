import { open } from 'node:fs/promises'
import { join } from 'node:path'
import { laborContext } from '../../../../utils/labor'
import { organizationId } from '../../../../utils/company'
import { courseError } from '../../../../utils/courses'
import { uploadsDirectory } from '../../../../utils/uploads'

export default defineEventHandler(async (event) => {
  const { manager, employeeId, companyId } = await laborContext(event)
  const doc = await usePrisma().laborDocument.findFirst({
    where: { id: organizationId(event), contract: { employee: { companyId }, ...(!manager && { employeeId }) } },
    include: { contract: { select: { employeeId: true } } },
  })
  const path = getQuery(event).signed === '1' ? doc?.signedPath : doc?.path
  if (!doc || !path) courseError('Documento no disponible.', 404)
  const file = await open(join(uploadsDirectory, path), 'r')
  try {
    if (employeeId === doc.contract.employeeId && doc.kind === 'BOLETA' && !doc.receivedAt) {
      await usePrisma().laborDocument.updateMany({ where: { id: doc.id, receivedAt: null }, data: { receivedAt: new Date() } })
    }
    setHeader(event, 'Content-Type', 'application/pdf')
    setHeader(event, 'Content-Disposition', 'attachment; filename="documento.pdf"')
    return await sendStream(event, file.createReadStream({ autoClose: false }))
  }
  finally { await file.close() }
})
