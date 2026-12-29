<script setup lang="ts">
import { DownloadIcon, EyeIcon, RefreshCwIcon, SearchIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { money } from '#shared/utils/payroll'
import { displayDate } from '#shared/utils/tareo'
import { limaTime } from '#shared/utils/interviews'

const props = defineProps<{ companyId: string }>()
const { token } = useAuth()
const headers = { authorization: 'Bearer ' + token.value }
const endpoint = `/api/rrhh/personal/labor/${props.companyId}` as const
const route = useRoute()
const period = computed(() => typeof route.query.periodo === 'string' ? route.query.periodo : '')
const { data, status, refresh, error } = useFetch(`${endpoint}/payslips` as const, { server: false, headers, query: { period } })
const selected = computed(() => data.value?.selected)
const rows = computed(() => data.value?.rows ?? [])
const tabs = [
  { key: 'all', label: 'Todas' }, { key: 'pending', label: 'Por publicar' },
  { key: 'published', label: 'Por recibir' }, { key: 'received', label: 'Recibidas' },
] as const
const tab = ref('all')
const search = ref('')
const site = ref('all')
const area = ref('all')
const page = ref(1)
const sites = computed(() => [...new Set(rows.value.map(r => r.branch))].sort())
const areas = computed(() => [...new Set(rows.value.filter(r => site.value === 'all' || site.value === r.branch).map(r => r.area))].sort())
const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const groups = computed(() => {
  const term = normalize(search.value.trim())
  const all = rows.value.filter(r => (site.value === 'all' || site.value === r.branch)
    && (area.value === 'all' || r.area === area.value)
    && normalize([r.name, r.dni, r.position, r.area].join(' ')).includes(term))
  return {
    all, pending: all.filter(r => !r.document),
    published: all.filter(r => r.document && !r.document.receivedAt),
    received: all.filter(r => r.document?.receivedAt),
  }
})
const filtered = computed(() => groups.value[tabs.find(t => t.key === tab.value)?.key ?? 'all'])
const visible = computed(() => filtered.value.slice((page.value - 1) * 10, page.value * 10))
const contract = ref('')
const current = computed(() => rows.value.find(row => row.id === contract.value))
const title = ref('')
const file = ref<File>()
const busy = ref(false)
const message = ref('')
const preview = ref('')
const previewTitle = ref('')
const range = (p: { start: string, end: string }) => displayDate(p.start.slice(0, 10)) + ' – ' + displayDate(p.end.slice(0, 10))
watch([search, site, area, tab], () => { page.value = 1 })
watch(site, () => { area.value = 'all' })
watch(filtered, list => { page.value = Math.min(page.value, Math.max(1, Math.ceil(list.length / 10))) })
function clear() {
  search.value = ''
  area.value = site.value = tab.value = 'all'
}
function changePeriod(value: string) {
  clear()
  navigateTo({ path: route.path, query: value ? { periodo: value } : {} }, { replace: true })
}
function openRecord(id: string) {
  if (!selected.value || status.value !== 'success') return
  contract.value = id
  title.value = 'Boleta de pago · ' + range(selected.value)
  message.value = ''
  file.value = undefined
}
const requestedContract = ref(route.query.contrato)
watch(status, (value) => {
  if (value === 'success' && typeof requestedContract.value === 'string') {
    if (rows.value.some(r => r.id === requestedContract.value)) openRecord(requestedContract.value)
    requestedContract.value = undefined
  }
}, { immediate: true })
async function publish() {
  const p = selected.value
  if (!p?.closed || !current.value || current.value.document || busy.value || !file.value) return
  if (file.value.size > 10 * 1024 * 1024) {
    message.value = 'El PDF debe pesar como máximo 10 MB.'
    return
  }
  const form = new FormData()
  form.set('action', 'payslip')
  form.set('period', p.id)
  form.set('contract', current.value.id)
  form.set('title', title.value.trim())
  form.set('file', file.value)
  busy.value = true
  message.value = ''
  try {
    await $fetch(endpoint, { method: 'POST', headers, body: form })
    file.value = undefined
    await refresh()
    toast.success('Boleta publicada en Mi información laboral.')
  }
  catch (e) { message.value = (e as { data?: { message?: string } }).data?.message ?? 'No se pudo publicar la boleta.' }
  finally { busy.value = false }
}
function previewFile() {
  if (!file.value) return
  previewTitle.value = file.value.name
  preview.value = URL.createObjectURL(file.value)
}
function closePreview() {
  if (preview.value) URL.revokeObjectURL(preview.value)
  preview.value = ''
}
onBeforeUnmount(closePreview)
async function read(doc: { id: string, title: string }, download = false) {
  if (busy.value) return
  busy.value = true
  try {
    const blob = await $fetch<Blob>(`${endpoint}/documents/${doc.id}`, { headers, responseType: 'blob', query: { view: 'gestion' } })
    const url = URL.createObjectURL(blob)
    if (download) {
      const link = document.createElement('a')
      link.href = url
      link.download = doc.title + '.pdf'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 30000)
    }
    else {
      previewTitle.value = doc.title
      preview.value = url
    }
  }
  catch { toast.error('No se pudo abrir la boleta.') }
  finally { busy.value = false }
}
</script>

<template>
  <div class="min-w-0 space-y-6">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-semibold tracking-tight">Boletas de pago</h1>
      <UiButton variant="outline" :disabled="status === 'pending'" @click="refresh()">
        <RefreshCwIcon :class="{ 'animate-spin': status === 'pending' }" /> Actualizar
      </UiButton>
    </header>
    <p v-if="error" role="alert">{{ error.statusCode === 403 ? 'Se requiere acceso de RRHH para gestionar boletas.' : 'No se pudieron cargar las boletas. Pulsa Actualizar para reintentar.' }}</p>
    <UiSkeleton v-else-if="!data || status === 'pending'" class="h-48" />
    <UiEmpty v-else-if="!data.periods.length" class="border py-14">
      <UiEmptyHeader>
        <UiEmptyTitle>No hay boletas disponibles</UiEmptyTitle>
        <UiEmptyDescription>Los trabajadores aparecerán cuando se cierre un periodo de pago con sus importes confirmados.</UiEmptyDescription>
      </UiEmptyHeader>
      <UiButton as-child><NuxtLink to="/planillas/periodos-de-pago">Ver periodos de pago</NuxtLink></UiButton>
    </UiEmpty>
    <template v-else>
      <div class="flex flex-wrap items-center gap-3">
        <UiLabel for="slip-period">Periodo de pago</UiLabel>
        <UiSelect :model-value="selected?.id" @update:model-value="v => changePeriod(String(v))">
          <UiSelectTrigger id="slip-period" class="w-full sm:w-auto"><UiSelectValue placeholder="Seleccionar periodo" /></UiSelectTrigger>
          <UiSelectContent>
            <UiSelectItem v-for="p in data.periods" :key="p.id" :value="p.id">{{ range(p) }} · {{ p.frequency }}{{ p.closed ? '' : ' · Histórico' }}</UiSelectItem>
          </UiSelectContent>
        </UiSelect>
        <UiButton v-if="selected?.closed" as-child variant="outline">
          <NuxtLink :to="{ path: '/planillas/periodos-de-pago', query: { periodo: selected.id } }">Ver cierre</NuxtLink>
        </UiButton>
      </div>
      <p v-if="!selected" role="alert">El periodo solicitado no está disponible. Selecciona otro periodo.</p>
      <UiTabs v-else v-model="tab" class="min-w-0 gap-5">
        <p v-if="!selected.closed" class="text-sm text-muted-foreground">Solo consulta de boletas anteriores. Para publicar nuevas boletas se requiere cerrar el periodo de pago.</p>
        <UiTabsList variant="line" class="h-auto w-full flex-wrap justify-start border-b">
          <UiTabsTrigger v-for="t in tabs" :key="t.key" :value="t.key" class="flex-none gap-2 sm:px-4">
            {{ t.label }} <UiBadge variant="secondary">{{ groups[t.key].length }}</UiBadge>
          </UiTabsTrigger>
        </UiTabsList>
        <div class="flex flex-wrap gap-3">
          <UiInputGroup class="min-w-52 flex-1 sm:max-w-md">
            <UiInputGroupAddon><SearchIcon /></UiInputGroupAddon>
            <UiInputGroupInput v-model="search" placeholder="Buscar por nombre, DNI, cargo o área…" aria-label="Buscar trabajador" />
          </UiInputGroup>
          <UiSelect v-model="site">
            <UiSelectTrigger aria-label="Sede" class="w-full sm:w-48"><UiSelectValue /></UiSelectTrigger>
            <UiSelectContent>
              <UiSelectItem value="all">Todas las sedes</UiSelectItem>
              <UiSelectItem v-for="s in sites" :key="s" :value="s">{{ s }}</UiSelectItem>
            </UiSelectContent>
          </UiSelect>
          <UiSelect v-model="area">
            <UiSelectTrigger aria-label="Área" class="w-full sm:w-48"><UiSelectValue /></UiSelectTrigger>
            <UiSelectContent>
              <UiSelectItem value="all">Todas las áreas</UiSelectItem>
              <UiSelectItem v-for="a in areas" :key="a" :value="a">{{ a }}</UiSelectItem>
            </UiSelectContent>
          </UiSelect>
          <UiButton v-if="search || site !== 'all' || area !== 'all'" variant="ghost" @click="clear">Limpiar filtros</UiButton>
        </div>
        <UiEmpty v-if="!visible.length" class="border py-14">
          <UiEmptyTitle>Sin resultados para esta selección</UiEmptyTitle>
          <UiButton variant="outline" @click="clear">Ver todos los trabajadores</UiButton>
        </UiEmpty>
        <template v-else>
          <div class="overflow-hidden rounded-xl border">
            <UiTable>
              <UiTableHeader><UiTableRow>
                <UiTableHead class="pl-4">Trabajador</UiTableHead><UiTableHead>Cargo y sede</UiTableHead>
                <UiTableHead class="text-right">Neto a pagar</UiTableHead><UiTableHead>Estado</UiTableHead><UiTableHead>Publicación</UiTableHead><UiTableHead>Recepción</UiTableHead>
                <UiTableHead class="pr-4 text-right">Boleta</UiTableHead>
              </UiTableRow></UiTableHeader>
              <UiTableBody>
                <UiTableRow v-for="r in visible" :key="r.id">
                  <UiTableCell class="py-4 pl-4">
                    <UiButton variant="link" class="h-auto p-0" @click="openRecord(r.id)">{{ r.name }}</UiButton>
                    <p class="text-muted-foreground">DNI {{ r.dni }}</p>
                  </UiTableCell>
                  <UiTableCell class="max-w-64 whitespace-normal">{{ r.position }}<p class="text-muted-foreground">{{ r.area }} · {{ r.branch }}</p></UiTableCell>
                  <UiTableCell class="text-right font-medium tabular-nums">{{ r.totals ? money(r.totals.net) : '—' }}</UiTableCell>
                  <UiTableCell><UiBadge :variant="r.document ? 'secondary' : 'outline'">{{ r.document?.receivedAt ? 'Recibida' : r.document ? 'Publicada' : 'Por publicar' }}</UiBadge></UiTableCell>
                  <UiTableCell>{{ r.document ? limaTime(r.document.createdAt) : '—' }}</UiTableCell>
                  <UiTableCell>{{ r.document?.receivedAt ? limaTime(r.document.receivedAt) : r.document ? 'Pendiente' : '—' }}</UiTableCell>
                  <UiTableCell class="pr-4 text-right">
                    <UiButton size="sm" variant="outline" @click="openRecord(r.id)">{{ r.document ? 'Ver boleta' : 'Publicar' }}</UiButton>
                  </UiTableCell>
                </UiTableRow>
              </UiTableBody>
            </UiTable>
          </div>
          <OrganizationListPagination v-model="page" :total="filtered.length" :page-size="10" />
        </template>
      </UiTabs>
    </template>
    <UiSheet :open="!!current" @update:open="v => { if (!v && !busy) contract = '' }">
      <UiSheetContent v-if="current && selected" class="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <UiSheetHeader class="border-b pr-10">
          <UiSheetTitle>{{ current.name }}</UiSheetTitle>
          <UiSheetDescription>DNI {{ current.dni }} · {{ current.position }} · {{ current.area }} · {{ current.branch }}</UiSheetDescription>
        </UiSheetHeader>
        <div class="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
          <h2 class="font-semibold">{{ selected.frequency }} · {{ range(selected) }}</h2>
          <dl v-if="current.totals" class="space-y-2 rounded-xl border bg-muted/30 p-4 text-sm tabular-nums">
            <div class="flex justify-between"><dt>Sueldo del periodo</dt><dd>{{ money(current.totals.base) }}</dd></div>
            <div class="flex justify-between"><dt>Ingresos adicionales</dt><dd>{{ money(current.totals.income) }}</dd></div>
            <div class="flex justify-between"><dt>Descuentos</dt><dd>{{ money(current.totals.deductions) }}</dd></div>
            <div class="flex justify-between border-t pt-2 font-semibold"><dt>Neto a pagar</dt><dd>{{ money(current.totals.net) }}</dd></div>
          </dl>
          <form v-if="!current.document && current.totals" class="space-y-4" @submit.prevent="publish">
            <UiField><UiFieldLabel for="slip-title">Título</UiFieldLabel><UiInput id="slip-title" v-model="title" required maxlength="180" /></UiField>
            <UiField>
              <UiFieldLabel for="slip-file">Boleta en PDF · hasta 10 MB</UiFieldLabel>
              <UiInput id="slip-file" type="file" required accept=".pdf" @change="file = ($event.target as HTMLInputElement).files?.[0]" />
              <UiFieldDescription>Comprueba el trabajador y los importes antes de publicar. El PDF quedará disponible en Mi información laboral y el periodo no podrá reabrirse.</UiFieldDescription>
            </UiField>
            <UiFieldError v-if="message">{{ message }}</UiFieldError>
            <div class="flex flex-wrap gap-2">
              <UiButton type="submit" :disabled="busy || !file || !title.trim()">Publicar boleta</UiButton>
              <UiButton v-if="file" type="button" variant="outline" :disabled="busy" @click="previewFile"><EyeIcon /> Ver PDF</UiButton>
            </div>
          </form>
          <template v-for="(doc, i) in current.document ? [current.document, ...current.history] : current.history" :key="doc.id">
            <h3 v-if="i === (current.document ? 1 : 0)" class="border-t pt-4 font-semibold">Otras boletas del contrato</h3>
            <UiCard class="gap-2 p-4">
              <strong class="wrap-anywhere">{{ doc.title }}</strong>
              <p v-if="doc.period" class="text-sm">{{ range(doc.period) }}</p>
              <p class="text-sm text-muted-foreground">Publicada el {{ limaTime(doc.createdAt) }}</p>
              <p class="text-sm">{{ doc.receivedAt ? 'Recibida el ' + limaTime(doc.receivedAt) : 'Pendiente de recepción' }}</p>
              <div class="flex flex-wrap gap-2">
                <UiButton size="sm" variant="outline" :disabled="busy" @click="read(doc)"><EyeIcon /> Ver PDF</UiButton>
                <UiButton size="sm" variant="outline" :disabled="busy" @click="read(doc, true)"><DownloadIcon /> Descargar</UiButton>
              </div>
            </UiCard>
          </template>
        </div>
        <UiDialog :open="!!preview" @update:open="v => { if (!v) closePreview() }">
          <UiDialogContent class="z-[60] h-[94dvh] max-h-[94dvh] grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] overflow-hidden p-3 sm:max-w-[min(96vw,80rem)]">
            <UiDialogHeader class="min-w-0 pr-9">
              <UiDialogTitle class="truncate">{{ previewTitle }}</UiDialogTitle>
              <UiDialogDescription>{{ current.name }}</UiDialogDescription>
            </UiDialogHeader>
            <TrainingPdfViewer v-if="preview" :src="preview" />
          </UiDialogContent>
        </UiDialog>
      </UiSheetContent>
    </UiSheet>
  </div>
</template>
