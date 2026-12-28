<script setup lang="ts">
import { CalendarDaysIcon, FilesIcon, FolderOpenIcon, RefreshCwIcon, SearchIcon, SignatureIcon } from '@lucide/vue'
import LaborDesk from '~/components/payroll/LaborDesk.vue'

const props = defineProps<{ companyId: string }>()
const { token } = useAuth()
const { data, status, refresh, error } = useFetch(`/api/rrhh/personal/labor/${props.companyId}/records` as const, {
  headers: { authorization: `Bearer ${token.value}` }, server: false,
})
const tab = ref('all')
const query = ref('')
const branch = ref('all')
const area = ref('all')
const state = ref('all')
const page = ref(1)
const pageSize = 10
const selected = ref('')
const initialTab = ref<'contratos' | 'vacaciones'>('contratos')
const current = computed(() => data.value?.find(row => row.id === selected.value))
const day = (value: string) => value.split('-').reverse().join('/')
const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const sites = computed(() => [...new Map(data.value?.map(row => [row.branch.id, row.branch.name]))])
const areas = computed(() => [...new Set(data.value?.map(row => row.area))].sort((a, b) => a.localeCompare(b, 'es')))
const groups = computed(() => {
  const term = normalize(query.value.trim())
  const all = (data.value ?? []).filter(row =>
    (branch.value === 'all' || row.branch.id === branch.value)
    && (area.value === 'all' || row.area === area.value)
    && (state.value === 'all' || row.state === state.value)
    && normalize([row.employee.fullName, row.employee.dni, row.position, row.area].join(' ')).includes(term))
  return { all, signatures: all.filter(row => row.unsigned), vacations: all.filter(row => row.pending) }
})
const tabs = [
  { key: 'all', label: 'Expedientes', icon: FilesIcon },
  { key: 'signatures', label: 'Por firmar', icon: SignatureIcon },
  { key: 'vacations', label: 'Vacaciones pendientes', icon: CalendarDaysIcon },
] as const
const filtered = computed(() => groups.value[tabs.find(t => t.key === tab.value)?.key ?? 'all'])
const visible = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize))
const hasFilters = computed(() => !!query.value || [area.value, branch.value, state.value].some(v => v !== 'all'))
watch([tab, query, branch, area, state], () => { page.value = 1 })
watch(filtered, rows => { page.value = Math.min(page.value, Math.max(1, Math.ceil(rows.length / pageSize))) })
function clearFilters() {
  query.value = ''
  branch.value = area.value = state.value = 'all'
}
function openRecord(id: string, section: 'contratos' | 'vacaciones' = tab.value === 'vacations' ? 'vacaciones' : 'contratos') {
  initialTab.value = section
  selected.value = id
}
</script>

<template>
  <div class="min-w-0 space-y-6">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-semibold tracking-tight">Expediente laboral</h1>
      <UiButton variant="outline" :disabled="status === 'pending'" @click="refresh()">
        <RefreshCwIcon :class="{ 'animate-spin': status === 'pending' }" /> Actualizar
      </UiButton>
    </header>
    <p v-if="error" role="alert">{{ error.statusCode === 403 ? 'Se requiere acceso de RRHH para gestionar expedientes.' : 'No se pudieron cargar los expedientes. Pulsa Actualizar para reintentar.' }}</p>
    <UiSkeleton v-else-if="!data" class="h-48" />
    <UiEmpty v-else-if="!data.length" class="border py-14">
      <UiEmptyHeader>
        <UiEmptyMedia variant="icon"><FilesIcon /></UiEmptyMedia>
        <UiEmptyTitle>Aún no hay expedientes</UiEmptyTitle>
        <UiEmptyDescription>Al registrar una contratación, el expediente aparecerá aquí.</UiEmptyDescription>
      </UiEmptyHeader>
      <UiButton as-child variant="outline"><NuxtLink to="/seleccion/contrataciones">Ir a Contrataciones</NuxtLink></UiButton>
    </UiEmpty>
    <UiTabs v-else v-model="tab" class="min-w-0 gap-5">
      <UiTabsList variant="line" class="h-auto w-full flex-wrap justify-start border-b">
        <UiTabsTrigger v-for="item in tabs" :key="item.key" :value="item.key" class="flex-none gap-2 sm:px-4">
          <component :is="item.icon" class="hidden sm:block" />{{ item.label }}
          <UiBadge variant="secondary" class="tabular-nums">{{ groups[item.key].length }}</UiBadge>
        </UiTabsTrigger>
      </UiTabsList>
      <div class="flex flex-wrap gap-3">
        <UiInputGroup class="min-w-52 flex-1 sm:max-w-md">
          <UiInputGroupAddon><SearchIcon /></UiInputGroupAddon>
          <UiInputGroupInput v-model="query" placeholder="Buscar por nombre, DNI, cargo o área…" aria-label="Buscar expedientes" />
        </UiInputGroup>
        <UiSelect v-model="branch">
          <UiSelectTrigger class="w-full sm:w-48" aria-label="Filtrar por sede"><UiSelectValue /></UiSelectTrigger>
          <UiSelectContent>
            <UiSelectItem value="all">Todas las sedes</UiSelectItem>
            <UiSelectItem v-for="[id, name] in sites" :key="id" :value="id">{{ name }}</UiSelectItem>
          </UiSelectContent>
        </UiSelect>
        <UiSelect v-model="area">
          <UiSelectTrigger class="w-full sm:w-48" aria-label="Filtrar por área"><UiSelectValue /></UiSelectTrigger>
          <UiSelectContent>
            <UiSelectItem value="all">Todas las áreas</UiSelectItem>
            <UiSelectItem v-for="name in areas" :key="name" :value="name">{{ name }}</UiSelectItem>
          </UiSelectContent>
        </UiSelect>
        <UiSelect v-model="state">
          <UiSelectTrigger class="w-full sm:w-48" aria-label="Estado del contrato"><UiSelectValue /></UiSelectTrigger>
          <UiSelectContent>
            <UiSelectItem value="all">Todos los contratos</UiSelectItem>
            <UiSelectItem v-for="value in ['Vigente', 'Por iniciar', 'Finalizado']" :key="value" :value="value">{{ value }}</UiSelectItem>
          </UiSelectContent>
        </UiSelect>
        <UiButton v-if="hasFilters" variant="ghost" @click="clearFilters">Limpiar filtros</UiButton>
      </div>
      <UiTabsContent v-for="item in tabs" :key="item.key" :value="item.key" class="min-w-0 space-y-4">
        <UiEmpty v-if="!filtered.length" class="border py-14">
          <UiEmptyHeader>
            <UiEmptyMedia variant="icon"><component :is="item.icon" /></UiEmptyMedia>
            <UiEmptyTitle>{{ hasFilters ? 'Sin coincidencias' : tab === 'vacations' ? 'No hay solicitudes de vacaciones pendientes' : 'No hay documentos pendientes de firma' }}</UiEmptyTitle>
          </UiEmptyHeader>
          <UiButton variant="outline" @click="tab = 'all'">Ver expedientes</UiButton>
        </UiEmpty>
        <template v-else>
          <div class="overflow-hidden rounded-xl border">
            <UiTable>
              <UiTableHeader>
                <UiTableRow>
                  <UiTableHead class="pl-4">Trabajador</UiTableHead>
                  <UiTableHead>Cargo y sede</UiTableHead>
                  <UiTableHead>Contrato</UiTableHead>
                  <UiTableHead>Documentos</UiTableHead>
                  <UiTableHead>Vacaciones</UiTableHead>
                  <UiTableHead class="pr-4 text-right">Expediente</UiTableHead>
                </UiTableRow>
              </UiTableHeader>
              <UiTableBody>
                <UiTableRow v-for="row in visible" :key="row.id">
                  <UiTableCell class="py-4 pl-4">
                    <UiButton variant="link" class="h-auto p-0" @click="openRecord(row.id)">{{ row.employee.fullName }}</UiButton>
                    <p class="text-muted-foreground">DNI {{ row.employee.dni }}</p>
                  </UiTableCell>
                  <UiTableCell class="max-w-64 whitespace-normal">{{ row.position }}<p class="text-muted-foreground">{{ row.area }} · {{ row.branch.name }}</p></UiTableCell>
                  <UiTableCell>
                    <UiBadge :variant="row.state === 'Vigente' ? 'secondary' : 'outline'">{{ row.state }}</UiBadge>
                    <p class="mt-1 text-muted-foreground">{{ day(row.start) }}{{ row.end ? ' – ' + day(row.end) : '' }}</p>
                  </UiTableCell>
                  <UiTableCell>
                    <UiButton variant="link" class="h-auto p-0" @click="openRecord(row.id, 'contratos')">
                      {{ row.unsigned ? row.unsigned + ' por firmar' : row.documents ? 'Firmados' : 'Sin documentos' }}
                    </UiButton>
                    <p v-if="row.documents" class="text-muted-foreground">{{ row.documents - row.unsigned }} de {{ row.documents }} firmados</p>
                  </UiTableCell>
                  <UiTableCell>
                    <UiButton variant="link" class="h-auto p-0" @click="openRecord(row.id, 'vacaciones')">
                      {{ row.pending ? row.pending + (row.pending === 1 ? ' solicitud pendiente' : ' solicitudes pendientes') : 'Sin pendientes' }}
                    </UiButton>
                    <p class="text-muted-foreground">Saldo de {{ row.balance }} días</p>
                  </UiTableCell>
                  <UiTableCell class="pr-4 text-right">
                    <UiButton size="sm" variant="outline" :aria-label="'Abrir expediente de ' + row.employee.fullName" @click="openRecord(row.id)"><FolderOpenIcon /> Abrir</UiButton>
                  </UiTableCell>
                </UiTableRow>
              </UiTableBody>
            </UiTable>
          </div>
          <OrganizationListPagination v-model="page" :total="filtered.length" :page-size="pageSize" />
        </template>
      </UiTabsContent>
    </UiTabs>
    <UiSheet :open="!!current" @update:open="v => { if (!v) selected = '' }">
      <UiSheetContent v-if="current" class="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <UiSheetHeader class="border-b pr-10">
          <UiSheetTitle class="wrap-anywhere">{{ current.employee.fullName }}</UiSheetTitle>
          <UiSheetDescription>DNI {{ current.employee.dni }} · {{ current.position }}</UiSheetDescription>
        </UiSheetHeader>
        <div class="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
          <div class="space-y-2 rounded-xl border p-4 text-sm">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong>{{ current.contractType }}</strong><UiBadge variant="secondary">{{ current.state }}</UiBadge>
            </div>
            <p>{{ current.area }} · {{ current.branch.name }}</p>
            <p class="text-muted-foreground">Desde {{ day(current.start) }}{{ current.end ? ' hasta ' + day(current.end) : ' · Sin fecha de fin' }}</p>
          </div>
          <LaborDesk :key="current.id" :company-id="companyId" section="expediente" :contract-id="current.id" :initial-tab="initialTab" @saved="refresh()" />
        </div>
      </UiSheetContent>
    </UiSheet>
  </div>
</template>
