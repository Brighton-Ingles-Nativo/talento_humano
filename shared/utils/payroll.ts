import type { TimesheetRow } from './tareo'

export const paySteps = ['DISPONIBLE', 'ABIERTO', 'PROCESADO', 'REVISADO', 'CERRADO'] as const
export const nextPayAction: Record<string, string> = {
  DISPONIBLE: 'Abrir periodo', ABIERTO: 'Procesar', PROCESADO: 'Confirmar revisión', REVISADO: 'Cerrar periodo', CERRADO: 'Reabrir periodo',
}
export type PayRow = TimesheetRow & { salaries: { from: string, until: string, amount: string }[] }
const currency = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' })
export const soles = (amount: string) => currency.format(Number(amount))
