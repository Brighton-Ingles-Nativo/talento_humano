import { laborContext } from '../../../../../../domains/rrhh/personal/policies/labor'
import { organizationId } from '../../../../../../core/companies/company'
import { getDocument } from '../../../../../../domains/rrhh/personal/services/get-document'

export default defineEventHandler(async (event) => {
  const context = await laborContext(event)
  const file = await getDocument(context, organizationId(event), getQuery(event))
  try {
    setHeader(event, 'Content-Type', 'application/pdf')
    setHeader(event, 'Content-Disposition', 'attachment; filename="documento.pdf"')
    return await sendStream(event, file.createReadStream({ autoClose: false }))
  }
  finally { await file.close() }
})
