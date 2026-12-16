export const contractTypes = ['Indefinido', 'Plazo fijo'] as const

function validDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= '0001-01-01'
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value
}

export function normalizeDniDate(raw?: string) {
  const value = raw?.trim() ?? ''
  const parts = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(value)
  const date = parts ? `${parts[3]}-${parts[2]!.padStart(2, '0')}-${parts[1]!.padStart(2, '0')}` : value
  return validDate(date) ? date : ''
}

export function parseHire(input: Record<string, unknown>) {
  const text = (key: string) => typeof input[key] === 'string' ? input[key].trim() : ''
  const dni = text('dni')
  const dniUbigeo = text('dniUbigeo')
  const fullName = text('fullName').replace(/\s+/g, ' ')
  if (input.dniUbigeo != null && input.dniUbigeo !== '' && !/^\d{6}$/.test(dniUbigeo)) return null
  if (input.fullName != null && (fullName.length < 2 || fullName.length > 180)) return null
  const birthDate = text('birthDate')
  const address = text('address')
  const startDate = text('startDate')
  const endDate = text('endDate')
  const contractType = text('contractType')
  const monthlySalary = String(input.monthlySalary ?? '').trim()
  if (!/^\d{8}$/.test(dni) || !address || address.length > 250 || !validDate(birthDate)
    || birthDate >= new Date().toISOString().slice(0, 10) || !validDate(startDate) || birthDate >= startDate
    || !contractTypes.some(type => type === contractType)
    || (contractType === 'Plazo fijo' ? !validDate(endDate) || endDate < startDate : !!endDate)
    || !/^\d{1,10}(\.\d{1,2})?$/.test(monthlySalary) || Number(monthlySalary) <= 0) return null
  return { dni, address, birthDate, startDate, endDate, contractType, monthlySalary, ...(dniUbigeo && { dniUbigeo }), ...(fullName && { fullName }) }
}
