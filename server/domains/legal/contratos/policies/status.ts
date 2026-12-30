import { rejectOperation } from '../../../../core/auth/area'

export function checkStatus(current: string | undefined, next: string) {
  const allowed = current === 'Por firmar' ? ['Borrador', 'Firmado'] : current === 'Firmado' ? [] : ['Borrador', 'Por firmar']
  if (!allowed.includes(next)) rejectOperation('Cambio de estado contractual no permitido.', 409)
}
