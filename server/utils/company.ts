import type { H3Event } from 'h3'
import type { Company } from '#shared/types/company'
import type { Prisma } from '../generated/prisma/client'
import { createError, getCookie, getHeader, getRouterParam, readBody, setHeader } from 'h3'
import { normalizeBranch, normalizeCompany, validateOrganization } from '#shared/utils/company-validation'
import { getUserByToken } from './auth'
import { usePrisma } from './prisma'

export async function requireCompanySession(event: H3Event, allowImageCookie = false) {
  setHeader(event, 'cache-control', 'private, no-store')
  const header = getHeader(event, 'authorization')
  const token = header?.startsWith('Bearer ') ? header.slice(7) : allowImageCookie ? getCookie(event, 'talento_auth_token') : undefined
  const user = token ? await getUserByToken(token) : null
  if (!user) throw createError({ statusCode: 401, message: 'Inicia sesión para gestionar las empresas.' })
  return user
}

export function organizationId(event: H3Event, key = 'id') {
  const id = getRouterParam(event, key) ?? ''
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    throw createError({ statusCode: 404, message: 'No se encontró el registro.' })
  }
  return id
}

export async function requireCompany(id: string) {
  const company = await usePrisma().company.findUnique({ where: { id }, select: { id: true } })
  if (!company) throw createError({ statusCode: 404, message: 'No se encontró la empresa.' })
  return company
}

export const companySelect = {
  id: true, ruc: true, legalName: true, tradeName: true, address: true, department: true, province: true,
  district: true, phone: true, email: true, active: true, logoUpdatedAt: true, createdAt: true, updatedAt: true,
  _count: { select: { branches: true } },
} satisfies Prisma.CompanySelect

export function serializeCompany(record: Prisma.CompanyGetPayload<{ select: typeof companySelect }>): Company {
  const { _count, logoUpdatedAt, createdAt, updatedAt, ...fields } = record
  return {
    ...fields, branchCount: _count.branches, createdAt: createdAt.toISOString(), updatedAt: updatedAt.toISOString(),
    logoUrl: logoUpdatedAt ? `/api/companies/${record.id}/logo?v=${logoUpdatedAt.getTime()}` : null,
  }
}

export async function readCompanyInput(event: H3Event) {
  const body = await readBody<unknown>(event)
  const errors = validateOrganization(body, 'company')
  if (Object.keys(errors).length) throw createError({ statusCode: 422, message: 'Revisa los datos de la empresa.', data: { errors } })
  return normalizeCompany(body as Record<string, unknown>)
}

export async function readBranchInput(event: H3Event) {
  const body = await readBody<unknown>(event)
  const errors = validateOrganization(body, 'branch')
  if (Object.keys(errors).length) throw createError({ statusCode: 422, message: 'Revisa los datos de la sede.', data: { errors } })
  return normalizeBranch(body as Record<string, unknown>)
}

export function handleOrganizationError(error: unknown, kind: 'company' | 'branch'): never {
  if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') {
    const field = kind === 'company' ? 'ruc' : 'code'
    const message = kind === 'company' ? 'Ya existe una empresa con este RUC.' : 'Ya existe una sede con este código en la empresa.'
    throw createError({ statusCode: 409, message, data: { errors: { [field]: message } } })
  }
  throw error
}
