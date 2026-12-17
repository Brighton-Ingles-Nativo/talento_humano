<script setup lang="ts">
import { BookUserIcon, PlusIcon, RefreshCwIcon, SearchIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { applicationStages } from '#shared/utils/applications'

const props = defineProps<{ companyId: string }>()
const route = useRoute()
const { token } = useAuth()
const headers = { authorization: `Bearer ${token.value}` }
const endpoint = `/api/talent/${props.companyId}` as const
const { data, status, refresh, error } = useFetch(endpoint, { headers, server: false })
const search = ref('')
const filter = ref('all')
const page = ref(1)
const pageSize = 10
const active = ref('')
const source = ref('')
const opening = ref('')
const registering = ref(false)
const busy = ref(false)
const date = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeZone: 'America/Lima' })
const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const candidates = computed(() => data.value?.candidates ?? [])
type Candidate = typeof candidates.value[number]
const filtered = computed(() => {
  const term = normalize(search.value.trim())
  return candidates.value.filter(c => (filter.value === 'all' || c.applications[0]?.status === filter.value)
    && normalize([c.name, c.email, c.phone, ...c.applications.map(a => a.opening.title)].join(' ')).includes(term))
})
const visible = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize))
const current = computed(() => candidates.value.find(c => c.id === active.value))
const authorized = computed(() => current.value?.applications.filter(a => a.contact) ?? [])
const selected = computed(() => authorized.value.find(a => a.id === source.value))
function available(c: Candidate) {
  const used = new Set(c.applications.map(a => a.openingId))
  return data.value?.openings.filter(o => !used.has(o.id)) ?? []
}
const options = computed(() => current.value ? available(current.value) : [])
watch([search, filter], () => { page.value = 1 })
function show(candidate: Candidate, apply = false) {
  active.value = candidate.id
  source.value = candidate.profileId ?? ''
  opening.value = ''
  registering.value = apply
}
watch([() => route.query.candidato, () => !!data.value], ([id]) => {
  const candidate = candidates.value.find(c => c.id === id)
  if (candidate) show(candidate)
}, { immediate: true })

async function reload() {
  await refresh()
  page.value = 1
}
async function submit() {
  if (busy.value || !selected.value || !options.value.some(o => o.id === opening.value)) return
  busy.value = true
  try {
    await $fetch(`${endpoint}/${source.value}/${opening.value}`, { method: 'POST', headers })
    registering.value = false
    opening.value = ''
    await reload()
    toast.success('Postulación registrada en la etapa Recibida.')
  }
  catch (err) {
    toast.error((err as { data?: { message?: string } }).data?.message || 'No se pudo registrar la postulación.')
    await reload()
    opening.value = ''
  }
  finally { busy.value = false }
}
</script>

<template>
  <div class="min-w-0 space-y-6">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-semibold tracking-tight">Banco de talentos</h1>
      <UiButton variant="outline" :disabled="status === 'pending'" @click="reload"><RefreshCwIcon :class="{ 'animate-spin': status === 'pending' }" /> Actualizar</UiButton>
    </header>
    <p v-if="error" role="alert">No se pudieron cargar los candidatos. Pulsa Actualizar para reintentar.</p>
    <UiSkeleton v-else-if="!data" class="h-48" />
    <UiEmpty v-else-if="!candidates.length" class="border py-14">
      <UiEmptyHeader>
        <UiEmptyMedia variant="icon"><BookUserIcon /></UiEmptyMedia>
        <UiEmptyTitle>Aún no hay postulantes</UiEmptyTitle>
        <UiEmptyDescription>Los candidatos aparecerán automáticamente al recibir su primera postulación.</UiEmptyDescription>
      </UiEmptyHeader>
      <UiButton as-child><NuxtLink to="/seleccion/postulaciones">Ir a Postulaciones</NuxtLink></UiButton>
    </UiEmpty>
    <template v-else>
      <div class="flex flex-wrap gap-3">
        <UiInputGroup class="min-w-52 flex-1 sm:max-w-md">
          <UiInputGroupAddon><SearchIcon /></UiInputGroupAddon>
          <UiInputGroupInput v-model="search" placeholder="Buscar por nombre, contacto o puesto…" aria-label="Buscar candidatos" />
        </UiInputGroup>
        <UiSelect v-model="filter">
          <UiSelectTrigger class="w-full sm:w-56" aria-label="Último resultado"><UiSelectValue /></UiSelectTrigger>
          <UiSelectContent>
            <UiSelectItem value="all">Todos los resultados</UiSelectItem>
            <UiSelectItem v-for="(label, key) in applicationStages" :key="key" :value="key">{{ label }}</UiSelectItem>
          </UiSelectContent>
        </UiSelect>
      </div>
      <UiEmpty v-if="!visible.length" class="border">
        <UiEmptyTitle>Sin coincidencias</UiEmptyTitle>
        <UiButton variant="outline" @click="search = ''; filter = 'all'">Limpiar filtros</UiButton>
      </UiEmpty>
      <template v-else>
        <div class="overflow-hidden rounded-xl border">
          <UiTable>
            <UiTableHeader>
              <UiTableRow>
                <UiTableHead class="pl-4">Candidato</UiTableHead><UiTableHead>Último puesto</UiTableHead>
                <UiTableHead>Postulaciones</UiTableHead><UiTableHead>Último resultado</UiTableHead>
                <UiTableHead class="pr-4 text-right">Acciones</UiTableHead>
              </UiTableRow>
            </UiTableHeader>
            <UiTableBody>
              <UiTableRow v-for="candidate in visible" :key="candidate.id">
                <UiTableCell class="py-4 pl-4">
                  <button class="cursor-pointer font-medium hover:underline" @click="show(candidate)">{{ candidate.name }}</button>
                  <p class="text-muted-foreground">{{ candidate.email }}</p>
                </UiTableCell>
                <UiTableCell>{{ candidate.applications[0]!.opening.title }}<p class="text-muted-foreground">{{ candidate.applications[0]!.opening.branch.name }}</p></UiTableCell>
                <UiTableCell class="tabular-nums">{{ candidate.applications.length }}</UiTableCell>
                <UiTableCell><UiBadge variant="secondary">{{ applicationStages[candidate.applications[0]!.status] }}</UiBadge></UiTableCell>
                <UiTableCell class="space-x-2 pr-4 text-right">
                  <UiButton variant="ghost" size="sm" @click="show(candidate)">Ver ficha</UiButton>
                  <UiButton v-if="candidate.profileId" size="sm" variant="outline" :disabled="!available(candidate).length" @click="show(candidate, true)"><PlusIcon /> Postular</UiButton>
                  <UiBadge v-else variant="outline">Solo historial</UiBadge>
                </UiTableCell>
              </UiTableRow>
            </UiTableBody>
          </UiTable>
        </div>
        <OrganizationListPagination v-model="page" :total="filtered.length" :page-size="pageSize" />
      </template>
    </template>
    <UiSheet :open="!!current" @update:open="value => { if (!value && !busy) active = '' }">
      <UiSheetContent v-if="current" class="data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <UiSheetHeader class="border-b p-6">
          <UiSheetTitle class="wrap-anywhere">{{ current.name }}</UiSheetTitle>
          <UiSheetDescription class="wrap-anywhere">{{ current.email }} · {{ current.phone }}</UiSheetDescription>
        </UiSheetHeader>
        <div class="min-h-0 space-y-5 overflow-y-auto px-6 pb-6">
          <UiField v-if="authorized.length">
            <UiFieldLabel for="talent-cv">CV y datos autorizados</UiFieldLabel>
            <UiSelect v-model="source" :disabled="busy">
              <UiSelectTrigger id="talent-cv" class="w-full"><UiSelectValue /></UiSelectTrigger>
              <UiSelectContent>
                <UiSelectItem v-for="a in authorized" :key="a.id" :value="a.id">{{ a.opening.title }} · {{ date.format(new Date(a.createdAt)) }} · {{ a.id.slice(0, 6) }}</UiSelectItem>
              </UiSelectContent>
            </UiSelect>
            <UiFieldDescription v-if="selected?.contact">{{ selected.contact.fullName }} · {{ selected.contact.phone }}</UiFieldDescription>
          </UiField>
          <RecruitmentResumeActions :key="selected?.id ?? current.applications[0]!.id" :company-id="companyId" :application-id="selected?.id ?? current.applications[0]!.id" :name="selected?.contact?.fullName ?? current.name" :position="selected?.opening.title ?? current.applications[0]!.opening.title" />
          <p v-if="!selected" class="text-sm text-muted-foreground">El último CV está disponible para consulta. Su reutilización en otra convocatoria requiere autorización del candidato.</p>
          <p v-else-if="!options.length" class="text-sm text-muted-foreground">No hay convocatorias publicadas en las que esta persona aún no participe.</p>
          <UiButton v-else-if="!registering" class="w-full" @click="registering = true"><PlusIcon /> Postular a convocatoria</UiButton>
          <form v-else class="space-y-3 rounded-lg border p-4" @submit.prevent="submit">
            <UiField>
              <UiFieldLabel for="target-opening">Nueva convocatoria</UiFieldLabel>
              <UiSelect v-model="opening" :disabled="busy">
                <UiSelectTrigger id="target-opening" class="w-full"><UiSelectValue placeholder="Seleccionar convocatoria" /></UiSelectTrigger>
                <UiSelectContent>
                  <UiSelectItem v-for="o in options" :key="o.id" :value="o.id">{{ o.title }} · {{ o.branch.name }} · {{ o.id.slice(0, 6) }}</UiSelectItem>
                </UiSelectContent>
              </UiSelect>
            </UiField>
            <div class="flex flex-wrap justify-end gap-2">
              <UiButton type="button" variant="outline" :disabled="busy" @click="registering = false; opening = ''">Cancelar</UiButton>
              <UiButton type="submit" :disabled="busy || !opening || !selected">{{ busy ? 'Registrando…' : 'Confirmar postulación' }}</UiButton>
            </div>
          </form>
          <UiSeparator />
          <h3 class="font-semibold">Historial de postulaciones</h3>
          <article v-for="a in current.applications" :key="a.id" class="space-y-2 border-l-2 pl-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <NuxtLink :to="{ path: '/seleccion/postulaciones', query: { postulacion: a.id } }" class="font-medium hover:underline">{{ a.opening.title }}</NuxtLink>
              <UiBadge variant="secondary">{{ applicationStages[a.status] }}</UiBadge>
            </div>
            <p class="text-xs text-muted-foreground">{{ a.opening.branch.name }} · {{ date.format(new Date(a.createdAt)) }}</p>
            <div v-for="entry in a.history" :key="entry.id" class="text-sm">
              <p class="text-xs text-muted-foreground">{{ applicationStages[entry.status] }} · {{ entry.author.name }} · {{ date.format(new Date(entry.createdAt)) }}</p>
              <p class="whitespace-pre-wrap wrap-anywhere">{{ entry.note }}</p>
            </div>
          </article>
          <UiSeparator />
          <RecruitmentTalentConsent :company-id="companyId" :application-id="current.profileId ?? current.applications[0]!.id" :authorized="!!current.profileId" @changed="active = ''; reload()" />
        </div>
      </UiSheetContent>
    </UiSheet>
  </div>
</template>
