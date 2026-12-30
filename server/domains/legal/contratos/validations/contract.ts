import { field, uuid } from '../../../../core/fields'
import { rejectOperation } from '../../../../core/auth/area'
import type { Contract } from '../types/contract'

export function contractInput(b: Partial<Contract>): Contract {
  if (b.status !== 'Borrador' && /BORRADOR|\[Completar cláusulas y firmas\]/i.test(b.content ?? '')) rejectOperation('Completa el borrador antes de registrar la firma.')
  if (!Number.isInteger(b.version) || Number(b.version) < 0) rejectOperation('Versión inválida.')
  return { saleId: uuid(b.saleId), content: field(b.content, 60000), status: field(b.status), version: Number(b.version) }
}
