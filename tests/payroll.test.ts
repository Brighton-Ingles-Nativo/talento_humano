import assert from 'node:assert/strict'
import test from 'node:test'
import { cents, canUseMonthly, summarize, type PayRow } from '../shared/utils/payroll'

test('importes en céntimos, sin redondear fracciones no admitidas', () => {
  assert.equal(cents('1400,50'), 140050)
  assert.equal(cents('0.1'), 10)
  for (const value of ['', '-1', '1.009', '1e3', '1,2.3']) assert.equal(cents(value), null)
})

test('la confirmación mensual excluye incidencias, periodos parciales y ajustes previos', () => {
  const row: PayRow = {
    id: 'a', name: 'Persona', dni: '', position: '', branch: '', area: '', days: 20, ordinary: 9600,
    late: 0, lateMinutes: 0, extra: 0, medical: 0, permits: 0, rest: 8, holidays: 1, nonWorking: 0,
    salaries: [], absent: 0, monthlyBase: 145050,
  }
  assert.equal(canUseMonthly(row), true)
  assert.equal(canUseMonthly({ ...row, monthlyBase: undefined }), false)
  for (const key of ['extra', 'late', 'medical', 'permits', 'absent', 'vacations']) assert.equal(canUseMonthly({ ...row, [key]: 1 }), false)
  const adjusted = { ...row, amounts: { base: 145050, overtime: 125, bonus: 20, commission: 5, absence: 0, delay: 40, other: 10 } }
  assert.equal(canUseMonthly(adjusted), false)
  assert.deepEqual(summarize([row, adjusted, { ...adjusted, confirmed: true }]), {
    count: 1, base: 145050, income: 150, deductions: 50, net: 145150,
  })
})
