import type { PayRow } from '#shared/utils/payroll'

export const lastPayment = {
  orderBy: { version: 'desc' }, take: 1, select: { status: true, snapshot: true },
} as const

export function includesPayment(period: { payEvents: { status: string, snapshot: unknown }[] }, contractId: string) {
  const latest = period.payEvents[0]
  return latest?.status === 'CERRADO' && Array.isArray(latest.snapshot)
    && latest.snapshot.some((row: PayRow) => row.id === contractId && row.confirmed && row.amounts)
}
