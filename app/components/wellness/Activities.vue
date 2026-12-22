<script setup lang="ts">
import { CalendarDaysIcon, ListIcon, PlusIcon, ChevronLeftIcon, ChevronRightIcon, RefreshCwIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { monday, moveDay, weekdays, isoDay } from '#shared/utils/schedules'
import { wellnessStates } from '#shared/utils/wellness'
import { soles } from '#shared/utils/payroll'

const props = defineProps<{ companyId: string }>()
const { token } = useAuth()
const headers = { authorization: 'Bearer ' + token.value }
const url = `/api/rrhh/bienestar/${props.companyId}` as const
const { data, refresh, error, status } = useFetch(url, { headers, server: false })
type Activity = NonNullable<typeof data.value>['activities'][number]
type Entry = Activity['entries'][number]
const money = (amount: number) => soles((amount / 100).toFixed(2))
const dateLabel = (date: string) => date.slice(0, 10).split('-').reverse().join('/')
const selected = ref('')
const current = computed(() => data.value?.activities.find(a => a.id === selected.value))
const section = ref('info')
const view = ref('list')
const query = ref('')
const filter = ref('*')
const month = ref('')
watch(data, value => { if (!month.value && value) month.value = value.today.slice(0, 7) }, { immediate: true })
const rows = computed(() => data.value?.activities.filter(a =>
  (filter.value === '*' || filter.value === a.status)
  && (view.value === 'list' || a.date.startsWith(month.value))
  && [a.title, a.location, a.employee.fullName].join(' ').toLowerCase().includes(query.value.trim().toLowerCase()),
) ?? [])
const totals = computed(() => ({
  Presupuesto: rows.value.reduce((sum, a) => sum + a.budget, 0),
  Gastos: rows.value.reduce((sum, a) => sum + a.spent, 0),
  Saldo: rows.value.reduce((sum, a) => sum + a.balance, 0),
}))
function navigate(offset: number) {
  const first = new Date(month.value + '-01')
  first.setUTCMonth(first.getUTCMonth() + offset)
  month.value = isoDay(first).slice(0, 7)
}
const days = computed(() => {
  if (!month.value) return []
  const start = monday(month.value + '-01')
  return Array.from({ length: 42 }, (_, i) => moveDay(start, i))
})
const modal = ref('')
const busy = ref(false)
const message = ref('')
const file = ref<File>()
const form = reactive({ id: '', version: 0, entry: '', title: '', date: '', status: '', employeeId: '', amount: '', location: '', description: '' })
const names: Record<string, string> = { expense: 'Gasto', evidence: 'Evidencia', activity: 'Actividad' }
function show(a: Activity) {
  selected.value = a.id
  section.value = 'info'
}
function edit(action: string, a?: Activity, entry?: Entry, date?: string) {
  modal.value = action
  message.value = ''
  file.value = undefined
  const general = action === 'activity' || action === 'delete'
  Object.assign(form, {
    id: a?.id ?? '', version: a?.version ?? 0, entry: entry?.id ?? '',
    title: general ? a?.title ?? '' : entry?.title ?? '',
    date: date ?? entry?.date.slice(0, 10) ?? (general ? a?.date.slice(0, 10) : undefined) ?? data.value?.today,
    status: a?.status ?? wellnessStates[0], employeeId: a?.employeeId ?? '',
    amount: general ? ((a?.budget ?? 0) / 100).toFixed(2) : entry?.amount ? (entry.amount / 100).toFixed(2) : '',
    location: a?.location ?? '', description: a?.description ?? '',
  })
}
async function save() {
  if (busy.value) return
  busy.value = true
  const body = new FormData()
  for (const [key, value] of Object.entries(form)) body.set(key, String(value))
  body.set('action', modal.value)
  if (file.value) body.set('file', file.value)
  try {
    const result = await $fetch(url, { method: 'POST', headers, body })
    if (modal.value === 'delete') selected.value = ''
    if (modal.value === 'activity') {
      selected.value = result.id
      month.value = form.date.slice(0, 7)
      section.value = 'info'
    }
    modal.value = ''
    await refresh()
    toast.success('Cambios guardados')
  }
  catch (e) { message.value = (e as { data?: { message?: string } }).data?.message ?? 'No se pudo guardar.' }
  finally { busy.value = false }
}
async function download(entry: Entry) {
  try {
    const blob = await $fetch<Blob>(`${url}/${entry.id}`, { headers, responseType: 'blob' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = entry.filename ?? entry.title
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }
  catch { toast.error('No se pudo descargar el archivo.') }
}
const entries = computed(() => current.value?.entries.filter(e => (e.amount === null) === (section.value === 'evidence')) ?? [])
const deleting = computed(() => ['delete', 'remove'].includes(modal.value))
</script>
<template>
  <div class="min-w-0 space-y-4">
    <header class="flex flex-wrap items-center gap-2">
      <h1 class="mr-auto text-2xl font-semibold">Actividades de bienestar</h1>
      <UiButton variant="outline" size="icon" :disabled="status === 'pending'" aria-label="Actualizar" @click="refresh()"><RefreshCwIcon /></UiButton>
      <UiButton v-if="data" @click="edit('activity')"><PlusIcon /> Nueva actividad</UiButton>
    </header>
    <p v-if="error" role="alert">{{ error.statusCode === 403 ? 'Se requiere acceso de RRHH.' : 'No se pudieron cargar las actividades.' }}</p>
    <UiSkeleton v-else-if="!data" class="h-44" />
    <template v-else>
      <div class="grid gap-3 sm:grid-cols-3">
        <UiCard v-for="(amount, label) in totals" :key="label" class="gap-1 p-4">
          <span class="text-sm text-muted-foreground">{{ label }}</span>
          <strong class="text-xl tabular-nums" :class="{ 'text-destructive': amount < 0 }">{{ money(amount) }}</strong>
        </UiCard>
      </div>
      <UiTabs v-model="view" class="min-w-0 gap-4">
        <div class="flex flex-wrap items-center gap-2">
          <UiInput v-model="query" class="min-w-48 flex-1" aria-label="Buscar actividad" placeholder="Actividad, lugar o responsable" />
          <UiSelect v-model="filter"><UiSelectTrigger aria-label="Estado"><UiSelectValue /></UiSelectTrigger>
            <UiSelectContent><UiSelectItem value="*">Todos los estados</UiSelectItem><UiSelectItem v-for="s in wellnessStates" :key="s" :value="s">{{ s }}</UiSelectItem></UiSelectContent>
          </UiSelect>
          <UiTabsList><UiTabsTrigger value="list"><ListIcon /> Lista</UiTabsTrigger><UiTabsTrigger value="calendar"><CalendarDaysIcon /> Calendario</UiTabsTrigger></UiTabsList>
        </div>
        <UiTabsContent value="list" class="min-w-0">
          <UiEmpty v-if="!rows.length" class="border"><UiEmptyTitle>{{ data.activities.length ? 'Sin coincidencias' : 'Registra la primera actividad' }}</UiEmptyTitle></UiEmpty>
          <UiTable v-else>
            <UiTableHeader><UiTableRow><UiTableHead v-for="h in ['Actividad','Fecha','Responsable','Presupuesto','Gastos','Saldo','Estado']" :key="h">{{ h }}</UiTableHead></UiTableRow></UiTableHeader>
            <UiTableBody>
              <UiTableRow v-for="a in rows" :key="a.id" class="cursor-pointer" @click="show(a)">
                <UiTableCell><UiButton class="h-auto p-0" variant="link">{{ a.title }}</UiButton><p class="text-xs text-muted-foreground">{{ a.location }}</p></UiTableCell>
                <UiTableCell>{{ dateLabel(a.date) }}</UiTableCell><UiTableCell>{{ a.employee.fullName }}</UiTableCell>
                <UiTableCell>{{ money(a.budget) }}</UiTableCell><UiTableCell>{{ money(a.spent) }}</UiTableCell>
                <UiTableCell :class="{ 'text-destructive': a.balance < 0 }">{{ money(a.balance) }}</UiTableCell>
                <UiTableCell><UiBadge :variant="a.status === 'En ejecución' ? 'default' : 'secondary'">{{ a.status }}</UiBadge></UiTableCell>
              </UiTableRow>
            </UiTableBody>
          </UiTable>
        </UiTabsContent>
        <UiTabsContent value="calendar" class="space-y-3">
          <div class="flex items-center justify-center gap-3">
            <UiButton variant="outline" size="icon" aria-label="Mes anterior" @click="navigate(-1)"><ChevronLeftIcon /></UiButton>
            <strong class="capitalize">{{ new Date(month + '-01').toLocaleDateString('es-PE', { month: 'long', year: 'numeric', timeZone: 'UTC' }) }}</strong>
            <UiButton variant="outline" size="icon" aria-label="Mes siguiente" @click="navigate(1)"><ChevronRightIcon /></UiButton>
          </div>
          <div class="grid grid-cols-7 overflow-hidden rounded-lg border">
            <span v-for="d in weekdays" :key="d" class="bg-muted p-2 text-center text-sm">{{ d }}</span>
            <div v-for="day in days" :key="day" class="min-h-24 space-y-1 border-t border-r p-1" :class="{ 'bg-muted/40': !day.startsWith(month) }">
              <template v-if="day.startsWith(month)">
                <UiButton size="sm" :variant="day === data.today ? 'default' : 'ghost'" :aria-label="'Crear actividad el ' + dateLabel(day)" @click="edit('activity', undefined, undefined, day)">{{ day.slice(-2) }}</UiButton>
                <UiButton v-for="a in rows.filter(a => a.date.startsWith(day))" :key="a.id" variant="secondary" class="h-auto w-full justify-start whitespace-normal p-1 text-xs wrap-anywhere" @click="show(a)">{{ a.title }}</UiButton>
              </template>
            </div>
          </div>
        </UiTabsContent>
      </UiTabs>
    </template>
    <UiSheet :open="!!current" @update:open="v => { if (!v && !modal) selected = '' }">
      <UiSheetContent v-if="current" class="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        <UiSheetHeader class="border-b pr-10">
          <UiSheetTitle class="wrap-anywhere">{{ current.title }}</UiSheetTitle>
          <UiSheetDescription>{{ dateLabel(current.date) }} · {{ current.status }}</UiSheetDescription>
        </UiSheetHeader>
        <div class="min-h-0 space-y-4 overflow-y-auto p-4">
          <div class="flex flex-wrap justify-between gap-3 rounded-lg bg-muted p-3">
            <span>Presupuesto<br><strong>{{ money(current.budget) }}</strong></span>
            <span>Gastos<br><strong>{{ money(current.spent) }}</strong></span>
            <span>Saldo<br><strong :class="{ 'text-destructive': current.balance < 0 }">{{ money(current.balance) }}</strong></span>
          </div>
          <UiTabs v-model="section" class="gap-4">
            <UiTabsList class="h-auto max-w-full flex-wrap"><UiTabsTrigger value="info">Información</UiTabsTrigger><UiTabsTrigger value="expense">Gastos</UiTabsTrigger><UiTabsTrigger value="evidence">Evidencias</UiTabsTrigger></UiTabsList>
            <UiTabsContent value="info" class="space-y-4 wrap-anywhere">
              <p>Responsable · {{ current.employee.fullName }}</p><p>Lugar · {{ current.location }}</p>
              <p class="whitespace-pre-wrap">{{ current.description }}</p>
              <div class="flex gap-2">
                <UiButton @click="edit('activity', current)">Editar actividad</UiButton>
                <UiButton v-if="!current.entries.length" variant="outline" @click="edit('delete', current)">Eliminar</UiButton>
              </div>
            </UiTabsContent>
            <UiTabsContent v-for="kind in ['expense','evidence']" :key="kind" :value="kind" class="space-y-3">
              <UiButton @click="edit(kind, current)"><PlusIcon /> {{ kind === 'expense' ? 'Registrar gasto' : 'Adjuntar evidencia' }}</UiButton>
              <p v-if="!entries.length" class="text-muted-foreground">Sin registros.</p>
              <UiCard v-for="entry in entries" :key="entry.id" class="gap-2 p-3">
                <div class="flex justify-between gap-2"><strong class="wrap-anywhere">{{ entry.title }}</strong><strong v-if="entry.amount !== null">{{ money(entry.amount) }}</strong></div>
                <p>{{ dateLabel(entry.date) }}</p>
                <UiButton v-if="entry.filename" variant="link" class="h-auto justify-start whitespace-normal p-0 wrap-anywhere" @click="download(entry)">{{ entry.filename }}</UiButton>
                <div class="flex gap-2"><UiButton variant="outline" size="sm" @click="edit(kind, current, entry)">Editar</UiButton><UiButton variant="ghost" size="sm" @click="edit('remove', current, entry)">Eliminar</UiButton></div>
              </UiCard>
            </UiTabsContent>
          </UiTabs>
        </div>
      </UiSheetContent>
    </UiSheet>
    <UiDialog :open="!!modal && !deleting" @update:open="v => { if (!v && !busy) modal = '' }">
      <UiDialogScrollContent class="grid-cols-1 p-4">
        <UiDialogHeader class="pr-8">
          <UiDialogTitle>{{ names[modal] }}</UiDialogTitle>
          <UiDialogDescription>{{ modal === 'activity' ? 'Datos de la actividad y presupuesto en soles.' : current?.title }}</UiDialogDescription>
        </UiDialogHeader>
        <form class="space-y-3" @submit.prevent="save">
          <UiField><UiFieldLabel for="name">{{ modal === 'expense' ? 'Concepto' : 'Nombre' }}</UiFieldLabel><UiInput id="name" v-model="form.title" required maxlength="160" /></UiField>
          <div class="grid gap-3 sm:grid-cols-2">
            <UiField><UiFieldLabel for="date">Fecha</UiFieldLabel><UiInput id="date" v-model="form.date" type="date" required /></UiField>
            <UiField v-if="modal !== 'evidence'"><UiFieldLabel for="amount">{{ modal === 'activity' ? 'Presupuesto' : 'Monto' }} (S/)</UiFieldLabel><UiInput id="amount" v-model="form.amount" inputmode="decimal" required /></UiField>
          </div>
          <template v-if="modal === 'activity'">
            <UiField><UiFieldLabel for="location">Lugar</UiFieldLabel><UiInput id="location" v-model="form.location" required maxlength="200" /></UiField>
            <UiField><UiFieldLabel>Responsable</UiFieldLabel>
              <UiSelect v-model="form.employeeId"><UiSelectTrigger class="w-full"><UiSelectValue placeholder="Seleccionar trabajador" /></UiSelectTrigger>
                <UiSelectContent>
                  <UiSelectItem v-if="current && !data?.workers.some(w => w.id === current?.employeeId)" :value="current.employeeId">{{ current.employee.fullName }}</UiSelectItem>
                  <UiSelectItem v-for="w in data?.workers" :key="w.id" :value="w.id">{{ w.fullName }} · {{ w.dni }}</UiSelectItem>
                </UiSelectContent>
              </UiSelect>
              <UiFieldDescription v-if="!data?.workers.length">No hay trabajadores con contrato vigente.</UiFieldDescription>
            </UiField>
            <UiField><UiFieldLabel>Estado</UiFieldLabel><UiSelect v-model="form.status"><UiSelectTrigger class="w-full"><UiSelectValue /></UiSelectTrigger><UiSelectContent><UiSelectItem v-for="s in wellnessStates" :key="s" :value="s">{{ s }}</UiSelectItem></UiSelectContent></UiSelect></UiField>
            <UiField><UiFieldLabel for="description">Descripción</UiFieldLabel><UiTextarea id="description" v-model="form.description" maxlength="3000" /></UiField>
          </template>
          <UiField v-else>
            <UiFieldLabel for="file">{{ modal === 'expense' ? 'Comprobante (opcional)' : 'Evidencia' }}</UiFieldLabel>
            <UiInput id="file" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" :required="modal === 'evidence' && !form.entry" @change="file = ($event.target as HTMLInputElement).files?.[0]" />
            <UiFieldDescription>PDF, JPG, PNG o WebP de hasta 10 MB. {{ form.entry ? 'Adjunta otro archivo para reemplazar el actual.' : '' }}</UiFieldDescription>
          </UiField>
          <UiFieldError v-if="message">{{ message }}</UiFieldError>
          <UiDialogFooter><UiButton type="button" variant="outline" :disabled="busy" @click="modal = ''">Cancelar</UiButton><UiButton type="submit" :disabled="busy || (modal === 'activity' && !form.employeeId)">Guardar</UiButton></UiDialogFooter>
        </form>
      </UiDialogScrollContent>
    </UiDialog>
    <UiAlertDialog :open="deleting" @update:open="v => { if (!v && !busy) modal = '' }">
      <UiAlertDialogContent>
        <UiAlertDialogHeader><UiAlertDialogTitle>¿Eliminar este registro?</UiAlertDialogTitle><UiAlertDialogDescription class="wrap-anywhere">{{ form.title }} · Esta acción es definitiva.</UiAlertDialogDescription></UiAlertDialogHeader>
        <UiFieldError v-if="message">{{ message }}</UiFieldError>
        <UiAlertDialogFooter><UiAlertDialogCancel :disabled="busy">Cancelar</UiAlertDialogCancel><UiButton variant="destructive" :disabled="busy" @click="save">Eliminar</UiButton></UiAlertDialogFooter>
      </UiAlertDialogContent>
    </UiAlertDialog>
  </div>
</template>
