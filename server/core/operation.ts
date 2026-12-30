import { rejectOperation } from './auth/area'

export async function writeOperation(save: () => Promise<unknown>) {
  try {
    await save()
    return { ok: true }
  }
  catch (error) {
    if (error && typeof error === 'object' && 'code' in error && ['P2002', 'P2034'].includes(String(error.code))) {
      rejectOperation('Registro duplicado o actualizado por otro usuario. Revisa los datos.', 409)
    }
    throw error
  }
}
