export function useCourseSelection(companyId: string) {
  const route = useRoute()
  const last = useState('training-course-' + companyId, () => '')
  const selected = computed(() => typeof route.query.curso === 'string' ? route.query.curso : last.value)
  function remember(id: string) {
    last.value = id
  }
  function choose(id: string) {
    remember(id)
    return navigateTo({ path: route.path, query: { curso: id } })
  }
  return { selected, remember, choose }
}
