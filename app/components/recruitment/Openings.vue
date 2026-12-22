<script setup lang="ts">
import { ToggleGroup as UiToggleGroup, ToggleGroupItem as UiToggleGroupItem } from '~/components/ui/toggle-group'
import { Empty as UiEmpty, EmptyHeader as UiEmptyHeader, EmptyMedia as UiEmptyMedia, EmptyTitle as UiEmptyTitle, EmptyDescription as UiEmptyDescription } from '~/components/ui/empty'
import { AlertDialog as UiAlertDialog, AlertDialogTrigger as UiAlertDialogTrigger, AlertDialogContent as UiAlertDialogContent, AlertDialogHeader as UiAlertDialogHeader, AlertDialogTitle as UiAlertDialogTitle, AlertDialogDescription as UiAlertDialogDescription, AlertDialogFooter as UiAlertDialogFooter, AlertDialogCancel as UiAlertDialogCancel, AlertDialogAction as UiAlertDialogAction } from '~/components/ui/alert-dialog'
import { Drawer as UiDrawer, DrawerContent as UiDrawerContent, DrawerHeader as UiDrawerHeader, DrawerTitle as UiDrawerTitle, DrawerDescription as UiDrawerDescription, DrawerClose as UiDrawerClose, DrawerFooter as UiDrawerFooter } from '~/components/ui/drawer'
import { ArrowDownIcon, ArrowUpIcon, ArrowUpDownIcon, ArrowUpRightIcon, BriefcaseBusinessIcon, ChevronRightIcon, LayoutGridIcon, MapPinIcon, PlusIcon, SearchIcon, Table2Icon, UsersIcon, XIcon } from '@lucide/vue'
import { tableFeatures, useTable } from '@tanstack/vue-table'
import { toast } from 'vue-sonner'
import { previousStage, stages, transitions, type Stage } from '#shared/utils/openings'

type Branch = { id: string, name: string, areas?: { name: string }[] }
type Opening = {
  filled?: number
  _count?: { applications: number }
  id: string, branchId: string, branch: { name: string }, title: string, area: string, requirements: string, vacancies: number,
  status: Stage, createdAt: string, approvedAt: string | null, publishedAt: string | null, closedAt: string | null
}
type Board = { branches: Branch[], openings: Opening[] }
const props = defineProps<{ companyId: string, preview?: Board }>()
const { token } = useAuth()
const endpoint = `/api/rrhh/seleccion/openings/${props.companyId}`
const headers = { authorization: `Bearer ${token.value}` }
const { data, error, refresh } = useAsyncData<Board>(endpoint, () => props.preview
  ? Promise.resolve(props.preview)
  : $fetch<Board>(endpoint, { headers }))
const actions = { PENDIENTE: '', APROBADA: 'Aprobar', PUBLICADA: 'Publicar', CERRADA: 'Cerrar' }
const empty = () => ({ title: '', area: '', branchId: '', vacancies: 1, requirements: '' })
const form = ref(empty())
const areas = computed(() => {
  const branch = data.value?.branches.find(b => b.id === form.value.branchId)
  if (!branch) return []
  return branch.areas?.map(a => a.name) ?? [...new Set(props.preview?.openings.filter(o => o.branchId === branch.id).map(o => o.area))]
})
const panel = ref('')
const selected = computed(() => data.value?.openings.find(row => row.id === panel.value))
const busy = ref(false)
const filter = ref<Stage | 'all'>('all')
const query = ref('')
const layout = ref('cards')
const page = ref(1)
const pageSize = 9
const columns = [
  { accessorKey: 'title', header: 'Puesto' },
  { accessorKey: 'branch', header: 'Sede' },
  { accessorKey: 'vacancies', header: 'Vacantes' },
  { accessorKey: 'status', header: 'Estado' },
] as const
type SortKey = typeof columns[number]['accessorKey']
const sort = ref<SortKey>()
const descending = ref(false)
function order(key: SortKey) {
  descending.value = sort.value === key && !descending.value
  sort.value = key
}
function reset() {
  query.value = ''
  filter.value = 'all'
  page.value = 1
}
watch([query, filter, sort, descending], () => { page.value = 1 })
const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const rows = computed(() => {
  const search = normalize(query.value.trim())
  const result = (data.value?.openings ?? []).filter(row =>
    (filter.value === 'all' || row.status === filter.value)
    && normalize([row.title, row.area, row.branch.name].join(' ')).includes(search))
  const key = sort.value
  if (!key) return result
  const value = (row: Opening) => key === 'branch' ? row.branch.name : String(row[key])
  return result.sort((a, b) => (descending.value ? -1 : 1) * value(a).localeCompare(value(b), 'es', { numeric: true }))
})
const visible = computed(() => rows.value.slice((page.value - 1) * pageSize, page.value * pageSize))
const table = useTable({ features: tableFeatures({}), columns: [...columns], data: visible, getRowId: (row: Opening) => row.id })
function openForm() {
  form.value = empty()
  if (data.value?.branches.length === 1) form.value.branchId = data.value.branches[0]!.id
  panel.value = 'new'
}
const editing = ref(false)
watch(panel, () => { editing.value = false })
function edit(row: Opening) {
  const { title, area, vacancies, requirements, branchId } = row
  form.value = { title, area, vacancies, requirements, branchId: data.value?.branches.some(b => b.id === branchId) ? branchId : '' }
  editing.value = true
}

async function save(status?: Stage) {
  const row = selected.value
  const updating = editing.value
  if (!data.value || busy.value || (status || updating ? !row : panel.value !== 'new')) return
  busy.value = true
  try {
    if (props.preview) {
      const now = new Date().toISOString()
      const openings = [...data.value.openings]
      if (row && updating) {
        const branch = data.value.branches.find(b => b.id === form.value.branchId)!
        openings[openings.indexOf(row)] = { ...row, ...form.value, branch }
      }
      else if (row && row.status === 'CERRADA' && status) {
        openings[openings.indexOf(row)] = { ...row, status, closedAt: null }
      }
      else if (row && status) {
        const dateKey = status === 'APROBADA' ? 'approvedAt' : status === 'PUBLICADA' ? 'publishedAt' : 'closedAt'
        openings[openings.indexOf(row)] = { ...row, status, [dateKey]: now }
      }
      else {
        const branch = data.value.branches.find(b => b.id === form.value.branchId)!
        openings.unshift({ ...form.value, branch, id: crypto.randomUUID(), status: 'PENDIENTE', createdAt: now, approvedAt: null, publishedAt: null, closedAt: null })
      }
      data.value = { ...data.value, openings }
    }
    else if (row && updating) {
      await $fetch(`${endpoint}/${row.id}`, { method: 'PUT', headers, body: { ...form.value, from: row.status } })
    }
    else if (row) {
      await $fetch(`${endpoint}/${row.id}`, { method: 'PATCH', headers, body: { from: row.status, status } })
    }
    else {
      await $fetch(endpoint, { method: 'POST', headers, body: form.value })
    }
    if (!props.preview) await refresh()
    if (updating) {
      editing.value = false
      toast.success('Cambios guardados')
      return
    }
    reset()
    sort.value = undefined
    panel.value = ''
    toast.success(status ? 'Convocatoria ' + stages[status].toLowerCase() : 'Convocatoria enviada a aprobación')
  }
  catch {
    toast.error('No se guardó el cambio. Revisa los datos y el estado de la convocatoria.')
    if (!props.preview) await refresh()
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="min-w-0 space-y-6">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-semibold tracking-tight">Convocatorias</h1>
      <div class="flex flex-wrap gap-2">
        <UiButton v-if="!preview" as-child variant="outline"><NuxtLink to="/empleos" target="_blank">Portal de empleos <ArrowUpRightIcon /></NuxtLink></UiButton>
        <UiButton v-if="data?.branches.length" @click="openForm"><PlusIcon /> Nueva convocatoria</UiButton>
      </div>
    </header>
    <div v-if="error" role="alert">No se pudieron cargar las convocatorias. <UiButton variant="outline" @click="refresh()">Reintentar</UiButton></div>
    <UiSkeleton v-else-if="!data" class="h-40" />
    <template v-else>
      <UiEmpty v-if="!data.branches.length && !data.openings.length" class="border">
        <UiEmptyHeader>
          <UiEmptyMedia variant="icon"><MapPinIcon /></UiEmptyMedia>
          <UiEmptyTitle>Falta una sede activa</UiEmptyTitle>
          <UiEmptyDescription>Registra o activa una sede para abrir tu primera convocatoria.</UiEmptyDescription>
        </UiEmptyHeader>
        <UiButton as-child><NuxtLink :to="'/empresas/' + companyId">Gestionar sedes</NuxtLink></UiButton>
      </UiEmpty>
      <template v-else>
        <div class="flex flex-wrap items-center gap-3">
          <UiInputGroup class="min-w-48 flex-1 sm:max-w-md">
            <UiInputGroupAddon><SearchIcon /></UiInputGroupAddon>
            <UiInputGroupInput v-model="query" placeholder="Buscar puesto, área o sede…" aria-label="Buscar convocatorias" />
          </UiInputGroup>
          <UiSelect v-model="filter">
            <UiSelectTrigger aria-label="Filtrar por estado" class="w-44"><UiSelectValue /></UiSelectTrigger>
            <UiSelectContent>
              <UiSelectItem value="all">Todos los estados</UiSelectItem>
              <UiSelectItem v-for="(label, key) in stages" :key="key" :value="key">{{ label }}</UiSelectItem>
            </UiSelectContent>
          </UiSelect>
          <UiToggleGroup type="single" :model-value="layout" variant="outline" class="ml-auto" aria-label="Vista" @update:model-value="value => { if (value) layout = String(value) }">
            <UiToggleGroupItem value="cards" aria-label="Tarjetas" title="Tarjetas"><LayoutGridIcon /></UiToggleGroupItem>
            <UiToggleGroupItem value="table" aria-label="Tabla" title="Tabla"><Table2Icon /></UiToggleGroupItem>
          </UiToggleGroup>
        </div>
        <UiEmpty v-if="!rows.length" class="border py-14">
          <UiEmptyHeader>
            <UiEmptyMedia variant="icon"><BriefcaseBusinessIcon /></UiEmptyMedia>
            <UiEmptyTitle>{{ data.openings.length ? 'Sin coincidencias' : 'Aún no hay convocatorias' }}</UiEmptyTitle>
            <UiEmptyDescription>{{ data.openings.length ? 'Prueba con otro puesto o estado.' : 'Crea la primera convocatoria con el botón Nueva convocatoria.' }}</UiEmptyDescription>
          </UiEmptyHeader>
          <UiButton v-if="data.openings.length" variant="outline" @click="reset">Limpiar filtros</UiButton>
        </UiEmpty>
        <div v-else-if="layout === 'cards'" class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <UiCard v-for="row in visible" :key="row.id" class="group relative gap-4 transition hover:border-primary/40 hover:shadow-md focus-within:ring-2">
            <UiCardHeader>
              <div class="mb-2 flex items-center justify-between gap-2">
                <RecruitmentStatus :status="row.status" />
                <span class="flex items-center gap-1.5 text-xs text-muted-foreground"><UsersIcon class="size-4" />{{ row.filled ?? 0 }}/{{ row.vacancies }} cubiertas</span>
              </div>
              <UiCardTitle class="text-lg wrap-anywhere"><button class="cursor-pointer text-left after:absolute after:inset-0" @click="panel = row.id">{{ row.title }}</button></UiCardTitle>
              <UiCardDescription class="wrap-anywhere">{{ row.area }}</UiCardDescription>
            </UiCardHeader>
            <UiCardFooter class="mt-auto gap-2 border-t text-sm">
              <MapPinIcon class="size-4 shrink-0 text-muted-foreground" /><span class="truncate">{{ row.branch.name }}</span>
              <ChevronRightIcon class="ml-auto size-4 transition-transform group-hover:translate-x-1" />
            </UiCardFooter>
          </UiCard>
        </div>
        <div v-else class="overflow-hidden rounded-xl border">
          <UiTable>
            <UiTableHeader>
              <UiTableRow>
                <UiTableHead v-for="column in columns" :key="column.accessorKey" :aria-sort="sort !== column.accessorKey ? 'none' : descending ? 'descending' : 'ascending'">
                  <UiButton variant="ghost" size="sm" @click="order(column.accessorKey)">
                    {{ column.header }} <component :is="sort !== column.accessorKey ? ArrowUpDownIcon : descending ? ArrowDownIcon : ArrowUpIcon" />
                  </UiButton>
                </UiTableHead>
              </UiTableRow>
            </UiTableHeader>
            <UiTableBody>
              <UiTableRow v-for="{ original: row } in table.getRowModel().rows" :key="row.id" class="cursor-pointer" @click="panel = row.id">
                <UiTableCell class="py-3 pl-4"><button class="font-medium hover:underline">{{ row.title }}</button><p class="text-muted-foreground">{{ row.area }}</p></UiTableCell>
                <UiTableCell class="pl-4">{{ row.branch.name }}</UiTableCell>
                <UiTableCell class="pl-4">{{ row.filled ?? 0 }}/{{ row.vacancies }} cubiertas</UiTableCell>
                <UiTableCell class="pl-4"><RecruitmentStatus :status="row.status" /></UiTableCell>
              </UiTableRow>
            </UiTableBody>
          </UiTable>
        </div>
        <OrganizationListPagination v-if="rows.length" v-model="page" :total="rows.length" :page-size="pageSize" />
      </template>
      <UiDrawer :open="!!panel" swipe-direction="right" @update:open="open => { if (!open && !busy) panel = '' }">
        <UiDrawerContent class="gap-0 data-[swipe-direction=right]:w-full data-[swipe-direction=right]:sm:max-w-lg">
          <UiDrawerHeader class="border-b p-6 pr-14">
            <UiDrawerTitle class="text-xl wrap-anywhere">{{ editing ? 'Editar convocatoria' : selected?.title || 'Nueva convocatoria' }}</UiDrawerTitle>
            <UiDrawerDescription>{{ editing ? (selected?.status === 'PUBLICADA' ? 'Los cambios se mostrarán en el portal al guardar.' : 'Guardar los cambios conservará el estado actual.') : selected ? selected.area + ' · ' + selected.branch.name : 'Completa los datos del puesto para solicitar la aprobación.' }}</UiDrawerDescription>
            <UiDrawerClose as-child><UiButton variant="ghost" size="icon" class="absolute top-5 right-4" aria-label="Cerrar panel"><XIcon /></UiButton></UiDrawerClose>
          </UiDrawerHeader>
          <div class="min-h-0 overflow-y-auto p-6">
            <div v-if="selected && !editing" class="space-y-7">
              <div class="flex items-center justify-between">
                <RecruitmentStatus :status="selected.status" />
                <span>{{ selected.filled ?? 0 }} de {{ selected.vacancies }} vacantes cubiertas</span>
              </div>
              <RecruitmentTimeline :row="selected" />
              <UiButton v-if="!preview" as-child variant="outline" class="w-full">
                <NuxtLink :to="{ path: '/seleccion/postulaciones', query: { convocatoria: selected.id } }"><UsersIcon /> Ver postulaciones ({{ selected._count?.applications ?? 0 }})</NuxtLink>
              </UiButton>
              <UiSeparator />
              <div class="space-y-2"><h2 class="font-semibold">Requisitos</h2><p class="whitespace-pre-wrap wrap-anywhere text-muted-foreground">{{ selected.requirements }}</p></div>
            </div>
            <form v-else-if="editing || panel === 'new'" id="new-opening" class="grid gap-4 sm:grid-cols-2" @submit.prevent="save()">
              <UiField>
                <UiFieldLabel for="position">Puesto</UiFieldLabel>
                <UiInput id="position" v-model="form.title" required maxlength="150" />
              </UiField>
              <UiField>
                <UiFieldLabel for="branch">Sede</UiFieldLabel>
                <UiSelect v-model="form.branchId" required @update:model-value="form.area = ''">
                  <UiSelectTrigger id="branch" class="w-full"><UiSelectValue placeholder="Seleccionar sede" /></UiSelectTrigger>
                  <UiSelectContent>
                    <UiSelectItem v-for="branch in data.branches" :key="branch.id" :value="branch.id">{{ branch.name }}</UiSelectItem>
                  </UiSelectContent>
                </UiSelect>
              </UiField>
              <UiField>
                <UiFieldLabel for="area">Área solicitante</UiFieldLabel>
                <UiSelect :key="form.branchId" v-model="form.area" required :disabled="!areas.length">
                  <UiSelectTrigger id="area" class="w-full"><UiSelectValue :placeholder="form.branchId ? 'Seleccionar área' : 'Selecciona una sede'" /></UiSelectTrigger>
                  <UiSelectContent>
                    <UiSelectItem v-for="area in areas" :key="area" :value="area">{{ area }}</UiSelectItem>
                  </UiSelectContent>
                </UiSelect>
                <NuxtLink v-if="form.branchId && !areas.length && !preview" class="text-sm underline" :to="{ path: '/empresas/' + companyId, query: { tab: 'areas', branch: form.branchId } }">
                  Registrar áreas en esta sede
                </NuxtLink>
              </UiField>
              <UiField>
                <UiFieldLabel for="vacancies">Vacantes</UiFieldLabel>
                <UiNumberField id="vacancies" v-model="form.vacancies" :min="selected?.filled || 1" :step="1" required>
                  <UiNumberFieldContent>
                    <UiNumberFieldDecrement />
                    <UiNumberFieldInput />
                    <UiNumberFieldIncrement />
                  </UiNumberFieldContent>
                </UiNumberField>
              </UiField>
              <UiField class="sm:col-span-2">
                <UiFieldLabel for="requirements">Requisitos</UiFieldLabel>
                <UiTextarea id="requirements" v-model="form.requirements" required maxlength="5000" rows="4" />
              </UiField>
            </form>
          </div>
          <UiDrawerFooter class="flex-row flex-wrap justify-end border-t p-5">
            <template v-if="selected && !editing">
              <UiButton variant="outline" :disabled="busy" @click="edit(selected)">Editar</UiButton>
              <template v-for="next in transitions[selected.status]" :key="next">
                <UiButton v-if="next !== 'CERRADA'" :disabled="busy" @click="save(next)">{{ actions[next] }}</UiButton>
                <UiAlertDialog v-else>
                  <UiAlertDialogTrigger as-child><UiButton variant="outline" :disabled="busy">Cerrar convocatoria</UiButton></UiAlertDialogTrigger>
                  <UiAlertDialogContent>
                    <UiAlertDialogHeader>
                      <UiAlertDialogTitle>¿Cerrar la convocatoria de {{ selected.title }}?</UiAlertDialogTitle>
                      <UiAlertDialogDescription>La oferta dejará de estar disponible en el portal. Podrás reabrirla desde su ficha.</UiAlertDialogDescription>
                    </UiAlertDialogHeader>
                    <UiAlertDialogFooter>
                      <UiAlertDialogCancel>Cancelar</UiAlertDialogCancel>
                      <UiAlertDialogAction variant="destructive" @click="save('CERRADA')">Confirmar cierre</UiAlertDialogAction>
                    </UiAlertDialogFooter>
                  </UiAlertDialogContent>
                </UiAlertDialog>
              </template>
              <span v-if="selected.status === 'CERRADA' && selected.filled === selected.vacancies" class="text-xs text-muted-foreground">Amplía las vacantes para reabrir.</span>
              <UiAlertDialog v-else-if="selected.status === 'CERRADA'">
                <UiAlertDialogTrigger as-child><UiButton :disabled="busy">Reabrir convocatoria</UiButton></UiAlertDialogTrigger>
                <UiAlertDialogContent>
                  <UiAlertDialogHeader>
                    <UiAlertDialogTitle>¿Reabrir la convocatoria de {{ selected.title }}?</UiAlertDialogTitle>
                    <UiAlertDialogDescription>
                      Volverá al estado «{{ stages[previousStage(selected)] }}».
                      <template v-if="selected.publishedAt">La oferta volverá a ser visible en el portal público.</template>
                    </UiAlertDialogDescription>
                  </UiAlertDialogHeader>
                  <UiAlertDialogFooter>
                    <UiAlertDialogCancel>Cancelar</UiAlertDialogCancel>
                    <UiAlertDialogAction @click="save(previousStage(selected))">Confirmar reapertura</UiAlertDialogAction>
                  </UiAlertDialogFooter>
                </UiAlertDialogContent>
              </UiAlertDialog>
            </template>
            <template v-else>
              <UiButton variant="outline" :disabled="busy" @click="editing ? editing = false : panel = ''">Cancelar</UiButton>
              <UiButton form="new-opening" type="submit" :disabled="busy || !form.branchId || !areas.includes(form.area) || !form.vacancies">{{ editing ? 'Guardar cambios' : 'Enviar a aprobación' }}</UiButton>
            </template>
          </UiDrawerFooter>
        </UiDrawerContent>
      </UiDrawer>
    </template>
  </div>
</template>
