<script setup lang="ts">
import { RefreshCwIcon, SearchIcon, UserRoundCheckIcon, UsersIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { applicationStages, reviewStages, type ApplicationStage } from '#shared/utils/applications'

const props = defineProps<{ companyId: string }>()
const { token } = useAuth()
const headers = { authorization: `Bearer ${token.value}` }
const endpoint = `/api/rrhh/seleccion/applications/${props.companyId}` as const
const { data, error, refresh, status } = useFetch(endpoint, { headers, server: false })
const route = useRoute()
const search = ref('')
const opening = ref('all')
const stage = ref<ApplicationStage | 'all'>('all')
const active = ref('')
const note = ref('')
const next = ref<ApplicationStage>('RECIBIDA')
const busy = ref(false)
const page = ref(1)
const pageSize = 10
const jobs = computed(() => new Map(data.value?.openings.map(o => [o.id, o])))
const published = computed(() => data.value?.openings.filter(o => o.accepting) ?? [])
const records = computed(() => data.value?.applications ?? [])
const current = computed(() => records.value.find(a => a.id === active.value))
const tab = ref('applications')
const agenda = computed(() => records.value.flatMap(a => a.interviews.map(item => ({
  ...item, fullName: a.fullName, title: jobs.value.get(a.openingId)?.title ?? '',
}))))
const pendingCount = computed(() => agenda.value.filter(item => item.status === 'PROGRAMADA').length)
async function interviewSaved(id: string) {
  await refresh()
  if (current.value?.id === id) next.value = current.value.status
  page.value = 1
}
const currentJob = computed(() => current.value && jobs.value.get(current.value.openingId))
async function hired() {
  await Promise.all([refresh(), refreshNuxtData('pending-hires')])
  next.value = 'CONTRATADA'
  note.value = ''
  page.value = 1
}
const related = computed(() => records.value.filter(a => a.candidateId === current.value?.candidateId && a.id !== active.value))
const date = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeZone: 'America/Lima' })
const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const filtered = computed(() => {
  const term = normalize(search.value.trim())
  return records.value.filter(a => (opening.value === 'all' || a.openingId === opening.value)
    && (stage.value === 'all' || a.status === stage.value)
    && normalize([a.fullName, a.candidate.email, a.phone, jobs.value.get(a.openingId)?.title].join(' ')).includes(term))
})
const visible = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize))
watch([opening, stage, search], () => { page.value = 1 })
watch([() => route.query.convocatoria, () => !!data.value], ([id, ready]) => {
  if (ready) opening.value = typeof id === 'string' && jobs.value.has(id) ? id : 'all'
}, { immediate: true })
function reset(id = 'all') {
  opening.value = id
  stage.value = 'all'
  search.value = ''
  page.value = 1
}
function show(id: string) {
  active.value = id
  note.value = ''
  next.value = current.value?.status ?? 'RECIBIDA'
}
watch([() => route.query.postulacion, () => !!data.value], ([id, ready]) => {
  if (ready && typeof id === 'string' && records.value.some(row => row.id === id)) show(id)
}, { immediate: true })
async function registered(id: string) {
  await refresh()
  reset(id)
  toast.success('Postulación registrada')
}
async function review(selectForHire = false) {
  if (!current.value || busy.value) return
  const target = selectForHire ? 'SELECCIONADA' : next.value
  busy.value = true
  try {
    await $fetch(`${endpoint}/${active.value}`, {
      method: 'PATCH', headers, body: { from: current.value.status, status: target, note: note.value },
    })
    await Promise.all([refresh(), refreshNuxtData('pending-hires')])
    next.value = target
    note.value = ''
    page.value = 1
    toast.success(target === 'SELECCIONADA' ? 'Postulante en Contrataciones · Pendientes' : 'Seguimiento guardado')
  }
  catch {
    toast.error('No se guardó el cambio. Actualiza la postulación.')
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="min-w-0 space-y-6">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-semibold tracking-tight">Postulaciones</h1>
      <div class="flex flex-wrap gap-2">
        <UiButton variant="outline" :disabled="status === 'pending'" @click="refresh()"><RefreshCwIcon :class="{ 'animate-spin': status === 'pending' }" /> Actualizar</UiButton>
        <RecruitmentApply v-if="published.length" :company-id="companyId" :openings="published" :opening-id="published.find(o => o.id === opening)?.id" @saved="registered" />
      </div>
    </header>
    <div v-if="error" role="alert">No se pudieron cargar las postulaciones. <UiButton variant="outline" @click="refresh()">Reintentar</UiButton></div>
    <UiSkeleton v-else-if="!data" class="h-48" />
    <template v-else>
      <UiTabs v-model="tab" class="min-w-0 gap-4">
        <UiTabsList>
          <UiTabsTrigger value="applications">Postulantes</UiTabsTrigger>
          <UiTabsTrigger value="interviews">Entrevistas <UiBadge v-if="pendingCount">{{ pendingCount }}</UiBadge></UiTabsTrigger>
        </UiTabsList>
        <UiTabsContent value="applications" class="min-w-0 space-y-4">
          <div class="flex flex-wrap gap-3">
            <UiInputGroup class="min-w-56 flex-1">
              <UiInputGroupAddon><SearchIcon /></UiInputGroupAddon>
              <UiInputGroupInput v-model="search" placeholder="Buscar por nombre, contacto o puesto…" aria-label="Buscar postulaciones" />
            </UiInputGroup>
            <UiSelect v-model="opening">
              <UiSelectTrigger aria-label="Convocatoria" class="w-full sm:w-72"><UiSelectValue /></UiSelectTrigger>
              <UiSelectContent>
                <UiSelectItem value="all">Todas las convocatorias</UiSelectItem>
                <UiSelectItem v-for="o in data.openings" :key="o.id" :value="o.id">{{ o.title }} · {{ o.branch }}</UiSelectItem>
              </UiSelectContent>
            </UiSelect>
            <UiSelect v-model="stage">
              <UiSelectTrigger aria-label="Etapa" class="w-full sm:w-48"><UiSelectValue /></UiSelectTrigger>
              <UiSelectContent>
                <UiSelectItem value="all">Todas las etapas</UiSelectItem>
                <UiSelectItem v-for="(label, key) in applicationStages" :key="key" :value="key">{{ label }}</UiSelectItem>
              </UiSelectContent>
            </UiSelect>
          </div>
          <UiEmpty v-if="!filtered.length" class="border">
            <UiEmptyHeader>
              <UiEmptyMedia variant="icon"><UsersIcon /></UiEmptyMedia>
              <UiEmptyTitle>{{ records.length ? 'Sin coincidencias' : 'Aún no hay postulaciones' }}</UiEmptyTitle>
              <UiEmptyDescription>{{ records.length ? 'Prueba con otros filtros.' : published.length ? 'Aquí aparecerán los registros manuales y las postulaciones del portal.' : 'Publica una convocatoria para recibir postulaciones.' }}</UiEmptyDescription>
            </UiEmptyHeader>
            <UiButton v-if="records.length" variant="outline" @click="reset()">Limpiar filtros</UiButton>
            <UiButton v-else as-child variant="outline"><NuxtLink :to="published.length ? '/empleos' : '/seleccion/convocatorias'">{{ published.length ? 'Ver portal de empleos' : 'Ir a convocatorias' }}</NuxtLink></UiButton>
          </UiEmpty>
          <template v-else>
            <div class="overflow-hidden rounded-xl border">
              <UiTable>
                <UiTableHeader>
                  <UiTableRow><UiTableHead class="pl-4">Postulante</UiTableHead><UiTableHead>Convocatoria</UiTableHead><UiTableHead>Etapa</UiTableHead><UiTableHead>Recepción</UiTableHead></UiTableRow>
                </UiTableHeader>
                <UiTableBody>
                  <UiTableRow v-for="item in visible" :key="item.id" class="cursor-pointer" @click="show(item.id)">
                    <UiTableCell class="py-4 pl-4"><button class="font-medium hover:underline">{{ item.fullName }}</button><p class="text-muted-foreground">{{ item.candidate.email }}</p></UiTableCell>
                    <UiTableCell>{{ jobs.get(item.openingId)?.title }}<p class="text-muted-foreground">{{ jobs.get(item.openingId)?.branch }}</p></UiTableCell>
                    <UiTableCell><UiBadge :variant="item.status === 'SELECCIONADA' ? 'default' : 'secondary'">{{ applicationStages[item.status] }}</UiBadge></UiTableCell>
                    <UiTableCell>{{ date.format(new Date(item.createdAt)) }}<p class="text-muted-foreground">{{ item.source }}</p></UiTableCell>
                  </UiTableRow>
                </UiTableBody>
              </UiTable>
            </div>
            <OrganizationListPagination v-model="page" :total="filtered.length" :page-size="pageSize" />
          </template>
        </UiTabsContent>
        <UiTabsContent value="interviews">
          <RecruitmentInterviewAgenda :items="agenda" @show="show" />
        </UiTabsContent>
      </UiTabs>
      <UiSheet :open="!!current" @update:open="value => { if (!value && !busy) active = '' }">
        <UiSheetContent v-if="current" class="data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
          <UiSheetHeader class="border-b p-6">
            <UiSheetTitle class="wrap-anywhere">{{ current.fullName }}</UiSheetTitle>
            <UiSheetDescription>{{ jobs.get(current.openingId)?.title }} · {{ jobs.get(current.openingId)?.branch }}</UiSheetDescription>
          </UiSheetHeader>
          <div class="min-h-0 space-y-5 overflow-y-auto px-6 pb-6">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="wrap-anywhere"><p>{{ current.candidate.email }}</p><p>{{ current.phone }}</p></div>
              <RecruitmentResumeActions :key="current.id" :company-id="companyId" :application-id="current.id" :name="current.fullName" :position="currentJob?.title" />
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <UiButton as-child size="sm" variant="outline">
                <NuxtLink :to="{ path: '/seleccion/banco-de-talentos', query: { candidato: current.candidateId } }">Ver en banco de talentos</NuxtLink>
              </UiButton>
            </div>
            <UiSeparator />
            <RecruitmentInterviewManager
              :key="current.id" :company-id="companyId" :application-id="current.id"
              :stage="current.status" :name="current.fullName" :phone="current.phone"
              :interviews="current.interviews" :interviewers="data.interviewers"
              :disabled="busy" @saved="interviewSaved"
            />
            <UiButton v-if="!current.contract && current.status !== 'SELECCIONADA'" class="w-full" :disabled="busy" @click="review(true)">
              <UserRoundCheckIcon /> Pasar a contratación
            </UiButton>
            <UiButton v-if="current.status === 'SELECCIONADA'" as-child variant="outline" class="w-full">
              <NuxtLink to="/seleccion/contrataciones">Ver pendientes de contratación</NuxtLink>
            </UiButton>
            <RecruitmentHire
              v-if="current.status === 'SELECCIONADA' && currentJob"
              :key="current.id" :company-id="companyId" :applicant="current" :job="currentJob"
              :disabled="busy || next !== current.status || !!note.trim()" @hired="hired"
            />
            <p v-if="current.status === 'SELECCIONADA' && (next !== current.status || note.trim())" class="text-sm text-muted-foreground">Guarda el seguimiento antes de contratar.</p>
            <UiCard v-if="current.contract">
              <UiCardHeader>
                <UiCardTitle>Contratación registrada</UiCardTitle>
                <UiCardDescription>{{ current.contract.position }} · {{ current.contract.area }} · {{ current.contract.branch.name }}</UiCardDescription>
              </UiCardHeader>
              <UiCardContent>
                <p>Contrato {{ current.contract.contractType.toLowerCase() }}</p>
                <p>Ingreso {{ current.contract.startDate.slice(0, 10).split('-').reverse().join('/') }}</p>
                <p v-if="current.contract.endDate">Fin {{ current.contract.endDate.slice(0, 10).split('-').reverse().join('/') }}</p>
              </UiCardContent>
            </UiCard>
            <form v-else class="space-y-4" @submit.prevent="review()">
              <UiField>
                <UiFieldLabel for="stage">Etapa de selección</UiFieldLabel>
                <UiSelect v-model="next">
                  <UiSelectTrigger id="stage" class="w-full"><UiSelectValue /></UiSelectTrigger>
                  <UiSelectContent><UiSelectItem v-for="(label, key) in reviewStages" :key="key" :value="key">{{ label }}</UiSelectItem></UiSelectContent>
                </UiSelect>
              </UiField>
              <UiField>
                <UiFieldLabel for="note">Observaciones internas</UiFieldLabel>
                <UiTextarea id="note" v-model="note" rows="3" maxlength="1500" placeholder="Registra acuerdos o resultados de la entrevista…" />
              </UiField>
              <UiButton type="submit" :disabled="busy || (current.status === next && !note.trim())">Guardar seguimiento</UiButton>
            </form>
            <UiSeparator />
            <h3 class="font-semibold">Historial</h3>
            <div v-for="entry in current.history" :key="entry.id" class="space-y-1 border-l-2 pl-3">
              <p class="font-medium">{{ applicationStages[entry.status] }}</p>
              <p class="text-xs text-muted-foreground">{{ entry.author.name }} · {{ date.format(new Date(entry.createdAt)) }}</p>
              <p class="whitespace-pre-wrap wrap-anywhere">{{ entry.note }}</p>
            </div>
            <p v-if="current.source === 'Portal'" class="text-muted-foreground">Recibida por el portal · {{ date.format(new Date(current.createdAt)) }}</p>
            <template v-if="related.length">
              <UiSeparator />
              <h3 class="font-semibold">Otras postulaciones con este correo</h3>
              <UiButton v-for="other in related" :key="other.id" variant="outline" class="w-full justify-between" :disabled="busy" @click="show(other.id)">
                <span class="truncate">{{ jobs.get(other.openingId)?.title }}</span>{{ applicationStages[other.status] }}
              </UiButton>
            </template>
          </div>
        </UiSheetContent>
      </UiSheet>
    </template>
  </div>
</template>
