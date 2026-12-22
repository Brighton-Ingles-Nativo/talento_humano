<script setup lang="ts">
import { ChevronLeftIcon, ChevronRightIcon, ClockIcon, RefreshCwIcon, CalendarDaysIcon, CalendarRangeIcon, ListIcon, ClipboardCheckIcon } from '@lucide/vue'
import { useIntervalFn } from '@vueuse/core'
import { toast } from 'vue-sonner'
import { blankMarks, clocks, clockLabels, clockNames, missingClocks, prettyMinutes, requestKinds } from '#shared/utils/attendance'
import { limaTime } from '#shared/utils/interviews'
import { daysInMonth, moveDay, moveMonth, monthLabel, monthStart, validDay, monday, weekdays } from '#shared/utils/schedules'

const props = defineProps<{ companyId: string }>()
const { token } = useAuth()
const headers = { authorization: 'Bearer ' + token.value }
const endpoint = `/api/rrhh/planillas/attendance/${props.companyId}` as const
const today = () => limaTime(new Date()).slice(0, 10)
const route = useRoute()
const requested = ref(validDay(route.query.fecha) ? route.query.fecha : '')
const span = ref<'week' | 'month'>('week')
const { data, error, refresh, status } = useFetch(() => `${endpoint}/${span.value === 'month' ? 'month' : 'week'}`, { headers, query: { date: requested }, server: false })
const date = computed(() => requested.value || data.value?.focus || today())
const first = computed(() => span.value === 'month' ? monthStart(date.value) : monday(date.value))
const days = computed(() => Array.from({ length: span.value === 'month' ? daysInMonth(first.value) : 7 }, (_, i) => moveDay(first.value, i)))
const tab = ref(requested.value ? 'day' : 'week')
const filter = ref('all')
const branch = ref('all')
const search = ref('')
const page = ref(1)
const selected = ref('')
const selectedDate = ref('')
const rows = computed(() => data.value?.start === first.value ? data.value.rows : [])
type Row = typeof rows.value[number]
const current = computed(() => rows.value.find(r => r.id === selected.value && r.date === selectedDate.value))
const short = (d: string) => d.slice(8) + '/' + d.slice(5, 7)
const full = (d: string) => d.split('-').reverse().join('/')
const dayName = (d: string) => weekdays[(new Date(d).getUTCDay() + 6) % 7]
const period = computed(() => tab.value === 'day' ? full(date.value) : tab.value === 'month' ? monthLabel(date.value) : short(first.value) + ' – ' + full(days.value[days.value.length - 1]!))
const branches = computed(() => [...new Set(rows.value.map(r => r.branch))])
function changeDate(value: unknown) {
  if (validDay(value)) {
    requested.value = value
    filter.value = 'all'
    page.value = 1
  }
}
function navigate(step: number) {
  changeDate(tab.value === 'day' ? moveDay(date.value, step) : tab.value === 'month' ? moveMonth(date.value, step) : moveDay(date.value, step * 7))
}
function pending(r: Row) {
  return r.records.filter(x => !x.outdated && x.status === 'PENDIENTE')
}
function openExtra(r: Row) {
  return r.metrics.extra > 0 && !r.records.some(x => x.kind === 'EXTRA' && !x.outdated)
}
function needsReview(r: Row) {
  return (!r.justified && r.issues.length > 0) || openExtra(r) || pending(r).length > 0
}
function state(r: Row) {
  if (r.status === 'Pendiente') return r.started ? 'Sin entrada' : 'Por iniciar'
  if (r.status === 'Marcación incompleta') return 'Incompleta'
  if (r.status.startsWith('Tardanza')) return '+' + r.metrics.late + ' min tarde'
  if (r.status.startsWith('Salida anticipada')) return 'Salió antes'
  if (r.status === 'En curso' && r.history[0]?.breakStart && !r.history[0]?.breakEnd) return 'En refrigerio'
  return r.status
}
function tone(r: Row) {
  if (!r.justified && r.issues.includes('Falta')) return 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
  if (needsReview(r) || (r.status === 'Pendiente' && r.started)) return 'bg-amber-500/10 text-amber-800 dark:text-amber-300'
  if (r.justified || ['Permiso', 'Descanso médico'].includes(r.status)) return 'bg-violet-500/10 text-violet-700 dark:text-violet-300'
  if (r.metrics.complete) return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
  return r.metrics.has ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300' : 'bg-muted text-muted-foreground'
}
const groups = [
  { id: 'all', label: 'Jornadas', match: (_r: Row) => true, color: 'bg-slate-400' },
  { id: 'present', label: 'Con entrada', match: (r: Row) => !!r.history[0]?.arrival, color: 'bg-emerald-500' },
  { id: 'late', label: 'Tardanzas', match: (r: Row) => r.metrics.late > 0, color: 'bg-amber-500' },
  { id: 'absent', label: 'Faltas', match: (r: Row) => r.issues.includes('Falta') && !r.justified, color: 'bg-rose-500' },
  { id: 'incomplete', label: 'Incompletas', match: (r: Row) => r.metrics.incomplete, color: 'bg-orange-500' },
  { id: 'pending', label: 'Con solicitudes pendientes', match: (r: Row) => pending(r).length > 0, color: 'bg-violet-500' },
]
const scoped = computed(() => rows.value.filter(r => (tab.value !== 'day' || r.date === date.value)
  && (branch.value === 'all' || r.branch === branch.value)
  && [r.name, r.dni, r.area, r.position, state(r)].some(v => v.toLowerCase().includes(search.value.trim().toLowerCase()))))
const summary = computed(() => groups.map(g => ({ ...g, count: scoped.value.filter(g.match).length })))
const matches = (r: Row) => groups.find(g => g.id === filter.value)!.match(r)
const reviewCount = computed(() => rows.value.filter(needsReview).length)
const filtered = computed(() => scoped.value.filter(r => matches(r) && (tab.value !== 'review' || needsReview(r)))
  .sort((a, b) => Number(!!pending(b).length) - Number(!!pending(a).length) || b.date.localeCompare(a.date)))
const people = computed(() => {
  const byWorker = new Map<string, Map<string, Row>>()
  const ids = new Set(filtered.value.map(r => r.id))
  for (const row of rows.value) {
    if (!ids.has(row.id)) continue
    if (!byWorker.has(row.id)) byWorker.set(row.id, new Map())
    byWorker.get(row.id)!.set(row.date, row)
  }
  return [...byWorker.values()].map((week) => {
    const entries = [...week.values()]
    return { person: entries[0]!, cells: days.value.map(d => week.get(d)), worked: entries.reduce((n, r) => n + r.metrics.worked, 0) }
  })
})
const slice = computed(() => (page.value - 1) * 15)
const visible = computed(() => filtered.value.slice(slice.value, slice.value + 15))
const visiblePeople = computed(() => people.value.slice(slice.value, slice.value + 15))
watch([tab, search, filter, branch], () => { page.value = 1 })
watch(tab, (t) => {
  filter.value = 'all'
  if (t === 'week' || t === 'month') span.value = t
})
useIntervalFn(() => { if (!selected.value && !busy.value && days.value.includes(today())) refresh() }, 60000)

const form = ref(blankMarks())
const correction = computed(() => route.query.corregir === 'marcas' && !!route.query.tareo
  && current.value?.id === route.query.contrato && current.value?.date === route.query.fecha && !!current.value?.metrics.incomplete)
const missing = computed(() => correction.value ? missingClocks(form.value) : [])
const reason = ref('')
const version = ref(0)
const busy = ref(false)
const message = ref('')
const section = ref('marks')
const editableKinds = { PERMISO: requestKinds.PERMISO, MEDICO: requestKinds.MEDICO, EXTRA: requestKinds.EXTRA, JUSTIFICACION: requestKinds.JUSTIFICACION }
const kind = ref<keyof typeof requestKinds>('PERMISO')
const until = ref('')
const note = ref('')
const file = ref<File>()
const leave = computed(() => kind.value === 'PERMISO' || kind.value === 'MEDICO')
function show(row: Row, view = 'summary') {
  selected.value = row.id
  selectedDate.value = row.date
  section.value = view
  version.value = row.version
  form.value = blankMarks()
  for (const k of clocks) form.value[k] = row.history[0]?.[k] ?? ''
  message.value = reason.value = note.value = ''
  kind.value = row.issues.length && !row.justified ? 'JUSTIFICACION' : openExtra(row) ? 'EXTRA' : 'PERMISO'
  until.value = row.date
  file.value = undefined
}
async function save(action: string, id = '') {
  const row = current.value
  if (busy.value || !row) return
  const returnToPeriod = action === 'manual' && correction.value
  if (returnToPeriod && missing.value.length) {
    message.value = 'Falta registrar ' + clockNames(form.value) + '.'
    return
  }
  busy.value = true
  message.value = ''
  try {
    if (action === 'manual') {
      await $fetch(endpoint, { headers, method: 'POST', body: {
        action, contractId: row.id, version: version.value, reason: reason.value, rows: [{ dni: row.dni, date: row.date, ...form.value }],
      } })
    }
    else {
      const body = new FormData()
      const fields = { action, id, contractId: row.id, kind: kind.value, start: row.date, end: until.value, reason: note.value }
      for (const [key, value] of Object.entries(fields)) body.set(key, value)
      if (action === 'create' && file.value) body.set('file', file.value)
      await $fetch(`${endpoint}/requests`, { method: 'POST', headers, body })
    }
    selected.value = ''
    toast.success('Asistencia actualizada')
    await refresh()
    if (returnToPeriod) await navigateTo({ path: '/planillas/tareo', query: { periodo: route.query.tareo } }, { replace: true })
  }
  catch (e) {
    message.value = (e as { data?: { message?: string } }).data?.message ?? 'No se pudo guardar.'
  }
  finally {
    busy.value = false
  }
}
async function download(id: string) {
  try {
    const blob = await $fetch<Blob>(`${endpoint}/${id}`, { headers, responseType: 'blob' })
    const a = document.createElement('a')
    const url = URL.createObjectURL(blob)
    a.href = url
    a.download = 'Sustento.pdf'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
  catch { toast.error('No se pudo descargar el documento.') }
}
let linked = false
watch(rows, (items) => {
  if (linked || !route.query.contrato) return
  const item = items.find(r => r.date === requested.value && r.id === route.query.contrato)
  if (item) {
    linked = true
    show(item, route.query.corregir === 'marcas' && item.metrics.incomplete ? 'marks' : pending(item).length ? 'requests' : 'summary')
  }
}, { immediate: true })
function imported(day: string) {
  tab.value = 'week'
  search.value = ''
  branch.value = 'all'
  if (day === requested.value) refresh()
  else changeDate(day)
}
</script>

<template>
  <div class="min-w-0 space-y-4">
    <header class="flex flex-wrap items-center gap-2">
      <div class="mr-auto">
        <h1 class="text-2xl font-semibold tracking-tight">Control de asistencia</h1>
        <UiButton v-if="route.query.tareo" variant="link" class="px-0" as-child>
          <NuxtLink :to="{ path: '/planillas/tareo', query: { periodo: route.query.tareo } }">Volver a incidencias de tareo</NuxtLink>
        </UiButton>
        <p class="text-sm text-muted-foreground">Compara las marcaciones con el turno de cada trabajador.</p>
      </div>
      <UiButton variant="outline" size="icon" aria-label="Actualizar" :disabled="status === 'pending'" @click="refresh()"><RefreshCwIcon /></UiButton>
      <PayrollAttendanceImport :company-id="companyId" @saved="imported" />
      <UiButton @click="tab = 'day'; changeDate(today()); search = ''; branch = 'all'"><ClockIcon /> Registrar hoy</UiButton>
    </header>
    <div class="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3">
      <UiButton variant="outline" size="icon" aria-label="Periodo anterior" @click="navigate(-1)"><ChevronLeftIcon /></UiButton>
      <strong class="min-w-32 text-center text-sm tabular-nums">{{ period }}</strong>
      <UiButton variant="outline" size="icon" aria-label="Periodo siguiente" @click="navigate(1)"><ChevronRightIcon /></UiButton>
      <UiInput type="date" class="w-40" aria-label="Ir a fecha" :model-value="date" @update:model-value="changeDate" />
      <UiButton variant="outline" size="sm" @click="tab = 'day'; changeDate(today())">Hoy</UiButton>
      <UiButton v-if="data?.latest" class="ml-auto" variant="link" size="sm" @click="tab = 'day'; changeDate(data.latest)">Última marcación · {{ full(data.latest) }}</UiButton>
    </div>
    <p v-if="error" role="alert">No se pudo cargar la asistencia. <UiButton variant="outline" @click="refresh()">Reintentar</UiButton></p>
    <UiSkeleton v-else-if="!data || data.start !== first" class="h-60" />
    <template v-else>
      <div class="flex flex-wrap items-center gap-2">
        <UiTabs v-model="tab" class="mr-auto">
          <UiTabsList class="h-auto flex-wrap">
            <UiTabsTrigger value="month"><CalendarRangeIcon /> Mes</UiTabsTrigger>
            <UiTabsTrigger value="week"><CalendarDaysIcon /> Semana</UiTabsTrigger>
            <UiTabsTrigger value="day"><ListIcon /> Día</UiTabsTrigger>
            <UiTabsTrigger value="review"><ClipboardCheckIcon /> Por revisar <UiBadge variant="secondary">{{ reviewCount }}</UiBadge></UiTabsTrigger>
          </UiTabsList>
        </UiTabs>
        <UiInput v-model="search" class="w-full sm:w-64" placeholder="Nombre, DNI, área o estado" aria-label="Buscar trabajador" />
        <UiSelect v-model="branch">
          <UiSelectTrigger aria-label="Sede"><UiSelectValue /></UiSelectTrigger>
          <UiSelectContent>
            <UiSelectItem value="all">Todas las sedes</UiSelectItem>
            <UiSelectItem v-for="b in branches" :key="b" :value="b">{{ b }}</UiSelectItem>
          </UiSelectContent>
        </UiSelect>
      </div>
      <div v-if="tab !== 'review'" class="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        <UiButton
          v-for="g in summary" :key="g.id" variant="outline" :aria-pressed="filter === g.id"
          class="h-auto flex-col items-start gap-1 rounded-xl px-3 py-3 text-left whitespace-normal"
          :class="filter === g.id && 'border-primary bg-primary/5 ring-1 ring-primary'"
          @click="filter = filter === g.id ? 'all' : g.id"
        >
          <span class="flex items-center gap-2 text-xs text-muted-foreground"><span class="size-2 shrink-0 rounded-full" :class="g.color" />{{ g.label }}</span>
          <strong class="text-2xl tabular-nums">{{ g.count }}</strong>
        </UiButton>
      </div>
      <p class="text-sm text-muted-foreground">
        <template v-if="tab === 'week' || tab === 'month'">{{ people.length }} trabajadores · Selecciona un día para ver el turno, las horas reales y las solicitudes.</template>
        <template v-else-if="tab === 'day'">Selecciona «Registrar» para ingresar las horas o abre una jornada para corregirla.</template>
        <template v-else>Incidencias, horas extras y solicitudes del periodo. Las solicitudes pendientes aparecen primero.</template>
      </p>
      <div class="min-w-0 overflow-x-auto rounded-xl border">
        <UiEmpty v-if="!filtered.length">
          <UiEmptyTitle>{{ tab === 'review' ? 'No hay jornadas por revisar' : 'Sin resultados para esta selección' }}</UiEmptyTitle>
          <UiButton variant="outline" @click="search = ''; branch = 'all'; filter = 'all'; tab = 'week'">Ver todo el periodo</UiButton>
        </UiEmpty>
        <UiTable v-else-if="tab === 'week' || tab === 'month'">
          <UiTableHeader>
            <UiTableRow>
              <UiTableHead class="sticky left-0 z-10 bg-background pl-4">Trabajador</UiTableHead>
              <UiTableHead v-for="d in days" :key="d" class="min-w-24 text-center" :class="date === d && 'bg-primary/5'">
                <UiButton variant="ghost" size="sm" @click="tab = 'day'; changeDate(d)">{{ dayName(d) }} {{ short(d) }}</UiButton>
              </UiTableHead>
              <UiTableHead class="text-center">Total</UiTableHead>
            </UiTableRow>
          </UiTableHeader>
          <UiTableBody>
            <UiTableRow v-for="{ person, cells, worked } in visiblePeople" :key="person.id">
              <UiTableCell class="sticky left-0 z-10 max-w-48 bg-background pl-4">
                <p class="truncate font-semibold" :title="person.name">{{ person.name }}</p>
                <p class="truncate text-xs text-muted-foreground">{{ person.dni }} · {{ person.area }}</p>
              </UiTableCell>
              <UiTableCell v-for="(r, i) in cells" :key="i" class="p-1 text-center">
                <UiButton
                  v-if="r" variant="ghost" :title="r.label + ' · ' + r.status" :aria-label="person.name + ' ' + r.date + ' ' + r.status"
                  class="h-auto min-h-16 w-full flex-col gap-1 rounded-lg px-1 py-2 text-xs hover:ring-1 hover:ring-primary"
                  :class="[tone(r), !matches(r) && 'opacity-40']" @click="show(r)"
                >
                  <strong class="max-w-28 whitespace-normal">{{ state(r) }}</strong>
                  <span v-if="r.metrics.has" class="tabular-nums">{{ r.history[0]?.arrival || '—' }}–{{ r.history[0]?.departure || '—' }}</span>
                  <span v-else-if="r.shift" class="font-normal">Turno {{ r.shift.start }}</span>
                  <span v-if="pending(r).length" class="text-[10px] underline">Solicitud pendiente</span>
                  <span v-else-if="openExtra(r)" class="text-[10px]">+{{ r.metrics.extra }} min extra</span>
                </UiButton>
                <span v-else title="Fuera de contrato">—</span>
              </UiTableCell>
              <UiTableCell class="text-center font-semibold tabular-nums">{{ prettyMinutes(worked) }}</UiTableCell>
            </UiTableRow>
          </UiTableBody>
        </UiTable>
        <UiTable v-else>
          <UiTableHeader><UiTableRow>
            <UiTableHead class="pl-4">Trabajador</UiTableHead><UiTableHead>Turno previsto</UiTableHead>
            <UiTableHead>Entrada y salida</UiTableHead><UiTableHead>Refrigerio</UiTableHead>
            <UiTableHead>Trabajado</UiTableHead><UiTableHead>Estado y solicitudes</UiTableHead><UiTableHead />
          </UiTableRow></UiTableHeader>
          <UiTableBody>
            <UiTableRow v-for="r in visible" :key="r.id + r.date" class="cursor-pointer" @click="show(r)">
              <UiTableCell class="pl-4"><strong>{{ r.name }}</strong><p class="text-xs text-muted-foreground">{{ r.dni }} · {{ r.branch }} · {{ r.area }}</p></UiTableCell>
              <UiTableCell><strong v-if="tab === 'review'" class="block">{{ full(r.date) }}</strong>{{ r.label }}</UiTableCell>
              <UiTableCell>{{ r.history[0]?.arrival || '—' }} – {{ r.history[0]?.departure || '—' }}<p class="text-xs text-muted-foreground">{{ r.history[0]?.source }}</p></UiTableCell>
              <UiTableCell>{{ r.history[0]?.breakStart || '—' }} – {{ r.history[0]?.breakEnd || '—' }}</UiTableCell>
              <UiTableCell>{{ r.metrics.complete ? prettyMinutes(r.metrics.worked) : '—' }}</UiTableCell>
              <UiTableCell>
                <UiBadge variant="secondary" :class="tone(r)">{{ state(r) }}</UiBadge>
                <p v-for="x in pending(r)" :key="x.id" class="text-xs">{{ requestKinds[x.kind] }} por aprobar</p>
                <p v-if="openExtra(r)" class="text-xs">Extra · {{ prettyMinutes(r.metrics.extra) }} por solicitar</p>
              </UiTableCell>
              <UiTableCell>
                <UiButton variant="outline" size="sm" @click.stop="show(r, pending(r).length ? 'requests' : !r.locked && !r.version && tab === 'day' ? 'marks' : 'summary')">
                  {{ r.locked ? 'Tareo cerrado' : pending(r).length ? 'Revisar solicitud' : !r.version && tab === 'day' ? 'Registrar' : 'Ver detalle' }}
                </UiButton>
              </UiTableCell>
            </UiTableRow>
          </UiTableBody>
        </UiTable>
      </div>
      <OrganizationListPagination v-model="page" :total="tab === 'week' || tab === 'month' ? people.length : filtered.length" :page-size="15" />
    </template>
    <UiSheet :open="!!current" @update:open="v => { if (!v && !busy) selected = '' }">
      <UiSheetContent v-if="current" class="data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <UiSheetHeader class="border-b p-5">
          <UiSheetTitle>{{ current.name }}</UiSheetTitle>
          <UiSheetDescription>{{ full(current.date) }} · {{ current.label }} · {{ current.branch }}</UiSheetDescription>
        </UiSheetHeader>
        <div class="min-h-0 space-y-4 overflow-y-auto px-5 pb-6">
          <div class="flex flex-wrap gap-2">
            <UiBadge variant="secondary">{{ current.status }}</UiBadge>
            <UiBadge v-if="current.locked">Tareo cerrado · Solo lectura</UiBadge>
            <UiBadge v-for="issue in current.issues.filter(i => i !== current?.status)" :key="issue" variant="outline">{{ issue }}</UiBadge>
            <UiBadge v-if="current.metrics.extra" variant="outline">Extra · {{ prettyMinutes(current.metrics.extra) }}</UiBadge>
          </div>
          <UiTabs v-model="section" class="gap-4">
            <UiTabsList class="h-auto flex-wrap">
              <UiTabsTrigger value="summary">Jornada</UiTabsTrigger>
              <UiTabsTrigger value="marks">Marcaciones</UiTabsTrigger>
              <UiTabsTrigger value="requests">Solicitudes ({{ current.records.length }})</UiTabsTrigger>
              <UiTabsTrigger value="history">Historial</UiTabsTrigger>
            </UiTabsList>
            <UiTabsContent value="summary" class="space-y-4">
              <div class="rounded-xl border p-4">
                <h3 class="mb-3 font-semibold">Horario previsto y marcaciones</h3>
                <div class="grid grid-cols-[1.4fr_1fr_1fr] gap-y-3 text-sm tabular-nums">
                  <span /><span class="text-muted-foreground">Previsto</span><span class="text-muted-foreground">Real</span>
                  <template v-for="(k, i) in clocks" :key="k">
                    <span>{{ clockLabels[i] }}</span>
                    <span>{{ k === 'arrival' ? current.shift?.start ?? '—' : k === 'departure' ? current.shift?.end ?? '—' : '—' }}</span>
                    <strong>{{ current.history[0]?.[k] || '—' }}</strong>
                  </template>
                </div>
                <p v-if="current.shift" class="mt-3 text-xs text-muted-foreground">Refrigerio previsto · {{ current.shift.breakMinutes }} min</p>
                <p v-if="current.history[0]" class="mt-2 text-xs text-muted-foreground">{{ current.history[0].source }} · {{ current.history[0].author.name }} · {{ limaTime(current.history[0].createdAt) }}</p>
              </div>
              <div v-if="current.metrics.complete" class="rounded-xl bg-muted p-4 text-sm">
                Tiempo trabajado <strong class="float-right">{{ prettyMinutes(current.metrics.worked) }}</strong>
                <p v-if="current.metrics.extra" class="mt-2">Horas extras <strong class="float-right">{{ prettyMinutes(current.metrics.extra) }}</strong></p>
              </div>
              <p v-if="current.status === 'Pendiente'" class="text-sm">{{ current.started ? 'El turno ya empezó y aún no hay entrada registrada.' : 'El turno todavía no empieza.' }}</p>
              <p v-if="current.status === 'Falta'" class="text-sm">El turno terminó sin marcaciones ni permiso aprobado.</p>
              <UiButton v-if="!current.locked" class="w-full" @click="section = 'marks'">{{ current.version ? 'Corregir marcaciones' : 'Registrar marcaciones' }}</UiButton>
              <UiButton class="w-full" variant="outline" @click="section = 'requests'">
                {{ pending(current).length ? 'Revisar solicitudes pendientes' : 'Gestionar permisos, justificaciones y horas extras' }}
              </UiButton>
            </UiTabsContent>
            <UiTabsContent value="marks">
              <div v-if="correction && current.history[0]" class="mb-4 rounded-lg border bg-muted p-3 text-sm">
                <strong>Completa la marcación de {{ clockNames(current.history[0]) }}</strong>
                <p>Usa la hora real confirmada, escribe el motivo y guarda para volver al tareo.</p>
              </div>
              <form class="space-y-4" @submit.prevent="save('manual')">
                <fieldset :disabled="current.locked" class="space-y-4">
                <div class="grid grid-cols-2 gap-3">
                  <UiField v-for="(k, i) in clocks" :key="k">
                    <UiFieldLabel :for="k">{{ clockLabels[i] }} <span v-if="missing.includes(k)" class="text-destructive">Pendiente</span></UiFieldLabel>
                    <UiInput :id="k" v-model="form[k]" type="time" :aria-invalid="missing.includes(k)" :required="missing.includes(k)" />
                  </UiField>
                </div>
                <p class="text-xs text-muted-foreground">Hora de Lima. Si no registras el refrigerio se descontará el tiempo previsto en el turno.</p>
                <UiField v-if="version"><UiFieldLabel for="correction">Motivo de la corrección</UiFieldLabel><UiTextarea id="correction" v-model="reason" required maxlength="500" /></UiField>
                <UiButton type="submit" :disabled="busy"><ClockIcon /> {{ correction ? 'Guardar y volver al tareo' : 'Guardar marcaciones' }}</UiButton>
                </fieldset>
              </form>
            </UiTabsContent>
            <UiTabsContent value="requests" class="space-y-4">
              <article v-for="x in current.records" :key="x.id" class="space-y-2 rounded-lg border p-3 text-sm">
                <strong>{{ requestKinds[x.kind] }} {{ x.minutes ? prettyMinutes(x.minutes) : '' }}</strong>
                <p>{{ x.start }} – {{ x.end }} · {{ x.author }}</p><p class="wrap-anywhere">{{ x.reason }}</p>
                <UiBadge variant="secondary">{{ x.outdated ? 'Jornada modificada' : x.status }}</UiBadge> {{ x.reviewer }}
                <UiButton v-if="x.document" variant="outline" size="sm" @click="download(x.id)">Descargar PDF</UiButton>
                <UiButton v-if="x.kind === 'VACACIONES' && x.status === 'PENDIENTE'" as-child size="sm" variant="outline"><NuxtLink to="/seleccion/expediente">Gestionar vacaciones</NuxtLink></UiButton>
                <div v-else-if="!current.locked && x.status === 'PENDIENTE' && !x.outdated" class="flex gap-2">
                  <UiButton size="sm" :disabled="busy" @click="save('APROBADA', x.id)">Aprobar</UiButton>
                  <UiButton size="sm" variant="outline" :disabled="busy" @click="save('RECHAZADA', x.id)">Rechazar</UiButton>
                </div>
              </article>
              <form v-if="!current.locked" class="space-y-3" @submit.prevent="save('create')">
                <UiField>
                  <UiFieldLabel for="kind">Nueva solicitud</UiFieldLabel>
                  <UiSelect v-model="kind">
                    <UiSelectTrigger id="kind" class="w-full"><UiSelectValue /></UiSelectTrigger>
                    <UiSelectContent>
                      <UiSelectItem v-for="(label, key) in editableKinds" :key="key" :value="key" :disabled="key === 'EXTRA' ? !current.metrics.extra : key === 'JUSTIFICACION' && !current.issues.length">{{ label }}</UiSelectItem>
                    </UiSelectContent>
                  </UiSelect>
                </UiField>
                <UiField v-if="leave"><UiFieldLabel for="until">Hasta</UiFieldLabel><UiInput id="until" v-model="until" type="date" :min="current.date" required /></UiField>
                <UiField><UiFieldLabel for="note">Motivo</UiFieldLabel><UiTextarea id="note" v-model="note" required maxlength="500" /></UiField>
                <UiField><UiFieldLabel for="proof">Sustento PDF · hasta 5 MB</UiFieldLabel><UiInput id="proof" type="file" accept="application/pdf" @change="file = ($event.target as HTMLInputElement).files?.[0]" /></UiField>
                <UiButton type="submit" :disabled="busy">Registrar solicitud</UiButton>
              </form>
            </UiTabsContent>
            <UiTabsContent value="history" class="space-y-3">
              <p v-if="!current.history.length">Sin marcaciones registradas.</p>
              <article v-for="entry in current.history" :key="entry.id" class="space-y-2 rounded-lg border p-3 text-sm">
                <strong>{{ entry.source }} · {{ entry.author.name }}</strong>
                <p>{{ limaTime(entry.createdAt) }} · Versión {{ entry.version }}</p>
                <p v-for="(k, i) in clocks" :key="k">{{ clockLabels[i] }} · {{ entry[k] || '—' }}</p>
                <p class="wrap-anywhere">{{ entry.reason }}</p>
              </article>
            </UiTabsContent>
          </UiTabs>
          <UiFieldError v-if="message">{{ message }}</UiFieldError>
        </div>
      </UiSheetContent>
    </UiSheet>
  </div>
</template>
