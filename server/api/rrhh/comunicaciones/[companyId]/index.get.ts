import { laborContext } from '../../../../domains/rrhh/personal/policies/labor'
import { listPublications } from '../../../../domains/rrhh/comunicaciones/services/list-publications'

export default defineEventHandler(async (event) => {
  const context = await laborContext(event)
  return listPublications(context, getQuery(event))
})
