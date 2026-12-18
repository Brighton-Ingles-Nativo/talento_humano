export interface OrganizationAddress {
  address: string | null
  department: string | null
  province: string | null
  district: string | null
  phone: string | null
}

export interface CompanyInput extends OrganizationAddress {
  ruc: string
  legalName: string
  tradeName: string | null
  email: string | null
  active: boolean
}

export interface Company extends CompanyInput {
  id: string
  logoUrl: string | null
  branchCount: number
  createdAt: string
  updatedAt: string
}

export interface BranchInput extends OrganizationAddress {
  code: string
  name: string
  isMain: boolean
  active: boolean
}

export interface Branch extends BranchInput {
  id: string
  companyId: string
  createdAt: string
  updatedAt: string
}

export interface BranchArea {
  userCount: number
  id: string
  branchId: string
  name: string
}

export interface CompanyDetail {
  company: Company
  branches: (Branch & { areas: BranchArea[] })[]
}

export type CompanyRucData = Pick<CompanyInput, 'ruc' | 'legalName' | 'tradeName' | 'address' | 'department' | 'province' | 'district'>
