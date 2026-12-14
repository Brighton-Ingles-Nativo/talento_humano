export function useOrganizationList<T extends { active: boolean }>(rows: Ref<T[]>, searchable: (row: T) => string) {
  const search = ref('')
  const state = ref('all')
  const page = ref(1)
  const pageSize = 10
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const filtered = computed(() => rows.value.filter(row => (state.value === 'all' || row.active === (state.value === 'active'))
    && normalize(searchable(row)).includes(normalize(search.value.trim()))))
  const visible = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize))
  watch([search, state], () => { page.value = 1 })
  watch(() => filtered.value.length, (length) => { page.value = Math.min(page.value, Math.max(1, Math.ceil(length / pageSize))) })
  return { search, state, page, pageSize, filtered, visible }
}
