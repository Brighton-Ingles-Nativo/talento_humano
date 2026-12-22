import type { Company } from '#shared/types/company'

export function useCompanies() {
  const { token, user } = useAuth()
  const selectedId = useCookie<string | null>('rh_company', { default: () => null, sameSite: 'lax', path: '/' })
  const request = useFetch<Company[]>('/api/core/companies', {
    key: `companies:${user.value?.id ?? 'guest'}`,
    headers: { authorization: `Bearer ${token.value}` },
    default: () => [],
    watch: false,
  })
  const activeCompanies = computed(() => request.data.value.filter(company => company.active))
  const activeCompany = computed(() => activeCompanies.value.find(company => company.id === selectedId.value) ?? null)
  watch([activeCompanies, request.status], ([companies, status]) => {
    if (status !== 'success') return
    if (!companies.some(company => company.id === selectedId.value)) selectedId.value = companies[0]?.id ?? null
  }, { immediate: true })

  function selectCompany(id: string) {
    if (activeCompanies.value.some(company => company.id === id)) selectedId.value = id
  }

  return { ...request, activeCompanies, activeCompany, selectCompany }
}
