import type { TimesheetRow } from './tareo'

export const payLabels: Record<string, string> = {
  ABIERTO: 'En preparación', REVISADO: 'En revisión', CERRADO: 'Cerrado',
  PROCESADO: 'Procesado', DISPONIBLE: 'Disponible',
}
export const concepts = {
  base: 'Sueldo del periodo', overtime: 'Horas extras', bonus: 'Bonificaciones', commission: 'Comisiones',
  absence: 'Faltas', delay: 'Tardanzas', other: 'Otros descuentos',
}
export type Concept = keyof typeof concepts
export const fields = Object.keys(concepts) as Concept[]
export type Amounts = Record<Concept, number>
export type PayRow = TimesheetRow & {
  salaries: { from: string, until: string, amount: string }[]
  amounts?: Amounts
  note?: string
  confirmed?: boolean
  monthlyBase?: number
}
export function canUseMonthly(row: PayRow) {
  return !!row.monthlyBase && !row.amounts && !row.absent && !row.extra && !row.late && !row.lateMinutes
    && !row.medical && !row.permits && !row.vacations && row.days > 0
}
export function cents(value: string) {
  const match = /^(\d{1,10})(?:[.,](\d{1,2}))?$/.exec(value.trim())
  if (!match) return null
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
}
export function breakdown(a: Amounts) {
  const income = a.overtime + a.bonus + a.commission
  const deductions = a.absence + a.delay + a.other
  return { base: a.base, income, deductions, net: a.base + income - deductions }
}
export function summarize(rows: PayRow[]) {
  const result = { count: 0, base: 0, income: 0, deductions: 0, net: 0 }
  for (const row of rows) {
    if (!row.confirmed || !row.amounts) continue
    const amount = breakdown(row.amounts)
    result.count++
    result.base += amount.base
    result.income += amount.income
    result.deductions += amount.deductions
    result.net += amount.net
  }
  return result
}
const currency = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' })
export const soles = (amount: string) => currency.format(Number(amount))
export const money = (amount: number) => currency.format(amount / 100)
