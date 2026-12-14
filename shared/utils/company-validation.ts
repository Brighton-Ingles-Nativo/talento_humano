import type { BranchInput, CompanyInput } from '../types/company'

export type OrganizationErrors = Record<string, string>

export const organizationFieldLimits: Record<string, number> = {
  ruc: 11, legalName: 200, tradeName: 200, name: 200, code: 30,
  address: 250, department: 100, province: 100, district: 100, phone: 30, email: 254,
}

export function validateOrganization(value: unknown, kind: 'company' | 'branch'): OrganizationErrors {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { form: 'Revisa los datos del formulario.' }
  const data = value as Record<string, unknown>
  const errors: OrganizationErrors = {}
  const required = kind === 'company' ? ['ruc', 'legalName'] : ['code', 'name']
  const labels: Record<string, string> = {
    ruc: 'El RUC', legalName: 'La razón social', tradeName: 'El nombre comercial', name: 'El nombre',
    code: 'El código', address: 'La dirección', department: 'El departamento', province: 'La provincia',
    district: 'El distrito', phone: 'El teléfono', email: 'El correo',
  }
  for (const [field, limit] of Object.entries(organizationFieldLimits)) {
    const input = data[field]
    if (required.includes(field) && (typeof input !== 'string' || !input.trim())) {
      errors[field] = `${labels[field]} es obligatorio.`
    }
    else if (input !== undefined && input !== null && (typeof input !== 'string' || input.length > limit)) {
      errors[field] = `${labels[field]} debe tener como máximo ${limit} caracteres.`
    }
  }
  if (kind === 'company' && typeof data.ruc === 'string' && !/^\d{11}$/.test(data.ruc.trim())) {
    errors.ruc = 'Ingresa un RUC de 11 dígitos.'
  }
  if (kind === 'company' && typeof data.email === 'string' && data.email.trim()
    && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) errors.email = 'Ingresa un correo válido.'
  if (typeof data.active !== 'boolean') errors.active = 'Selecciona un estado válido.'
  if (kind === 'branch' && typeof data.isMain !== 'boolean') errors.isMain = 'Selecciona si es la sede principal.'
  if (kind === 'branch' && data.isMain === true && data.active === false) {
    errors.isMain = 'Una sede principal debe estar activa. Desmarca esta opción para desactivarla.'
  }
  return errors
}

function optional(value: unknown): string | null {
  return typeof value === 'string' ? value.trim() || null : null
}

export function normalizeOrganization(data: Record<string, unknown>) {
  return {
    address: optional(data.address), department: optional(data.department), province: optional(data.province),
    district: optional(data.district), phone: optional(data.phone), active: data.active as boolean,
  }
}

export function normalizeCompany(data: Record<string, unknown>): CompanyInput {
  return {
    ...normalizeOrganization(data), ruc: String(data.ruc).trim(), legalName: String(data.legalName).trim(),
    tradeName: optional(data.tradeName), email: optional(data.email)?.toLowerCase() ?? null,
  }
}

export function normalizeBranch(data: Record<string, unknown>): BranchInput {
  return {
    ...normalizeOrganization(data), code: String(data.code).trim().toUpperCase(),
    name: String(data.name).trim(), isMain: data.isMain as boolean,
  }
}
