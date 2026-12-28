<script setup lang="ts">
import { ClipboardListIcon, RefreshCwIcon, SearchIcon, UserRoundCheckIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'

const props = defineProps<{ companyId: string }>()
const { token } = useAuth()
const { data, status, refresh, error } = useFetch(`/api/rrhh/seleccion/hiring/${props.companyId}` as const, {
  headers: { authorization: `Bearer ${token.value}` }, server: false,
})
const tab = ref('pending')
const query = ref('')
const branch = ref('all')
const area = ref('all')
const page = ref(1)
const pageSize = 10
const tabs = [
  { key: 'pending', label: 'Pendientes', icon: ClipboardListIcon },
  { key: 'hired', label: 'Contratados', icon: UserRoundCheckIcon },
] as const
const groups = computed(() => ({
  pending: (data.value ?? []).filter(row => row.status === 'SELECCIONADA'),
  hired: (data.value ?? []).filter(row => row.status === 'CONTRATADA')
    .sort((a, b) => (b.contract?.createdAt ?? '').localeCompare(a.contract?.createdAt ?? '')),
}))
const sites = computed(() => [...new Map(data.value?.map(row => [row.job.branchId, row.job.branch]))])
const areas = computed(() => [...new Set((data.value ?? [])
  .filter(row => branch.value === 'all' || row.job.branchId === branch.value)
  .map(row => row.job.area))].sort((a, b) => a.localeCompare(b, 'es')))
const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const filtered = computed(() => {
  const term = normalize(query.value.trim())
  const rows = tab.value === 'pending' ? groups.value.pending : groups.value.hired
  return rows.filter(row => (branch.value === 'all' || row.job.branchId === branch.value)
    && (area.value === 'all' || row.job.area === area.value)
    && normalize([row.fullName, row.candidate.email, row.phone, row.job.title, row.job.area].join(' ')).includes(term))
})
const visible = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize))
const date = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeZone: 'America/Lima' })
const formatDay = (value: string) => value.split('-').reverse().join('/')
watch(areas, names => { if (!names.includes(area.value)) area.value = 'all' })
watch([tab, query, branch, area], () => { page.value = 1 })
function clearFilters() {
  query.value = ''
  branch.value = 'all'
  area.value = 'all'
}
async function reload() {
  await Promise.all([refresh(), refreshNuxtData('pending-hires')])
  page.value = 1
}
async function hired() {
  await reload()
  toast.success('El trabajador ya figura en Contratados.')
}
</script>

<template>
  <div class="min-w-0 space-y-6">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-semibold tracking-tight">Contrataciones</h1>
      <UiButton variant="outline" :disabled="status === 'pending'" @click="reload"><RefreshCwIcon :class="{ 'animate-spin': status === 'pending' }" /> Actualizar</UiButton>
    </header>
    <p v-if="error" role="alert">No se pudieron cargar las contrataciones. Pulsa Actualizar para reintentar.</p>
    <UiSkeleton v-else-if="!data" class="h-48" />
    <UiTabs v-else v-model="tab" class="min-w-0 gap-5">
      <UiTabsList variant="line" class="w-full justify-start border-b">
        <UiTabsTrigger v-for="item in tabs" :key="item.key" :value="item.key" class="flex-none gap-2 sm:px-4">
          <component :is="item.icon" class="hidden sm:block" />{{ item.label }}
          <UiBadge variant="secondary" class="tabular-nums">{{ groups[item.key].length }}</UiBadge>
        </UiTabsTrigger>
      </UiTabsList>
      <div v-if="data.length" class="flex flex-wrap gap-3">
        <UiInputGroup class="min-w-52 flex-1 sm:max-w-md">
          <UiInputGroupAddon><SearchIcon /></UiInputGroupAddon>
          <UiInputGroupInput v-model="query" placeholder="Buscar por nombre, contacto, cargo o área…" aria-label="Buscar personas" />
        </UiInputGroup>
        <UiSelect v-model="branch">
          <UiSelectTrigger class="w-full sm:w-56" aria-label="Filtrar por sede"><UiSelectValue /></UiSelectTrigger>
          <UiSelectContent>
            <UiSelectItem value="all">Todas las sedes</UiSelectItem>
            <UiSelectItem v-for="[id, name] in sites" :key="id" :value="id">{{ name }}</UiSelectItem>
          </UiSelectContent>
        </UiSelect>
        <UiSelect v-model="area">
          <UiSelectTrigger class="w-full sm:w-56" aria-label="Filtrar por área"><UiSelectValue /></UiSelectTrigger>
          <UiSelectContent>
            <UiSelectItem value="all">Todas las áreas</UiSelectItem>
            <UiSelectItem v-for="name in areas" :key="name" :value="name">{{ name }}</UiSelectItem>
          </UiSelectContent>
        </UiSelect>
        <UiButton v-if="query || branch !== 'all' || area !== 'all'" variant="ghost" @click="clearFilters">Limpiar filtros</UiButton>
      </div>
      <UiTabsContent v-for="item in tabs" :key="item.key" :value="item.key" class="min-w-0 space-y-4">
        <UiEmpty v-if="!filtered.length" class="border py-14">
          <UiEmptyHeader>
            <UiEmptyMedia variant="icon"><component :is="item.icon" /></UiEmptyMedia>
            <UiEmptyTitle>{{ groups[item.key].length ? 'Sin coincidencias' : tab === 'pending' ? 'No hay personas pendientes de contratación' : 'Aún no hay contrataciones' }}</UiEmptyTitle>
            <UiEmptyDescription v-if="!groups[item.key].length && tab === 'pending'">En Postulaciones, abre una ficha y pulsa «Pasar a contratación». La persona aparecerá aquí.</UiEmptyDescription>
          </UiEmptyHeader>
          <template v-if="!groups[item.key].length">
            <UiButton v-if="tab === 'pending'" as-child><NuxtLink to="/seleccion/postulaciones">Ir a Postulaciones</NuxtLink></UiButton>
            <UiButton v-else variant="outline" @click="tab = 'pending'">Ver pendientes</UiButton>
          </template>
        </UiEmpty>
        <template v-else>
          <div class="overflow-hidden rounded-xl border">
            <UiTable>
              <UiTableHeader>
                <UiTableRow>
                  <UiTableHead class="pl-4">{{ tab === 'pending' ? 'Postulante' : 'Trabajador' }}</UiTableHead>
                  <UiTableHead>Cargo y sede</UiTableHead>
                  <UiTableHead>{{ tab === 'pending' ? 'Selección' : 'Contrato' }}</UiTableHead>
                  <UiTableHead class="pr-4 text-right">{{ tab === 'pending' ? 'Incorporación' : 'Ingreso' }}</UiTableHead>
                </UiTableRow>
              </UiTableHeader>
              <UiTableBody>
                <UiTableRow v-for="row in visible" :key="row.id">
                  <UiTableCell class="py-4 pl-4">
                    <NuxtLink :to="{ path: '/seleccion/postulaciones', query: { postulacion: row.id } }" class="font-medium underline-offset-4 hover:underline">{{ row.fullName }}</NuxtLink>
                    <p class="text-muted-foreground">{{ row.candidate.email }}</p>
                  </UiTableCell>
                  <UiTableCell>{{ row.job.title }}<p class="text-muted-foreground">{{ row.job.area }} · {{ row.job.branch }}</p></UiTableCell>
                  <template v-if="row.contract">
                    <UiTableCell>{{ row.contract.type }}<p v-if="row.contract.end" class="text-muted-foreground">Hasta {{ formatDay(row.contract.end) }}</p></UiTableCell>
                    <UiTableCell class="pr-4 text-right tabular-nums">{{ formatDay(row.contract.start) }}</UiTableCell>
                  </template>
                  <template v-else>
                    <UiTableCell>{{ row.selectedAt ? date.format(new Date(row.selectedAt)) : 'Seleccionada' }}</UiTableCell>
                    <UiTableCell class="pr-4 text-right">
                      <UiBadge v-if="!row.job.active" variant="outline">Sede inactiva</UiBadge>
                      <div v-else class="inline-block">
                        <RecruitmentHire :company-id="companyId" :applicant="row" :job="row.job" :disabled="status === 'pending'" @hired="hired" />
                      </div>
                    </UiTableCell>
                  </template>
                </UiTableRow>
              </UiTableBody>
            </UiTable>
          </div>
          <OrganizationListPagination v-model="page" :total="filtered.length" :page-size="pageSize" />
        </template>
      </UiTabsContent>
    </UiTabs>
  </div>
</template>
