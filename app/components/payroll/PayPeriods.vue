<script setup lang="ts">
import { ArrowLeftIcon, ArrowRightIcon, HistoryIcon, RefreshCwIcon, SearchIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { displayDate, frequencies } from '#shared/utils/tareo'
import { breakdown, canUseMonthly, money, payLabels, summarize, type Concept } from '#shared/utils/payroll'
import { limaTime } from '#shared/utils/interviews'

const props = defineProps<{ companyId: string }>()
const { token } = useAuth()
const headers = { authorization: 'Bearer ' + token.value }
const endpoint = `/api/rrhh/planillas/payroll/${props.companyId}/periods` as const
const route = useRoute()
const id = computed(() => typeof route.query.periodo === 'string' ? route.query.periodo : '')
const { data, error, refresh, status } = useFetch(endpoint, { headers, query: { id, summary: '1' }, server: false })
const pay = computed(() => data.value?.selected)
const period = computed(() => data.value?.periods.find(p => p.id === id.value))
const range = (p: { start: string, end: string }) => displayDate(p.start) + ' – ' + displayDate(p.end)
const filter = ref('all')
const frequency = ref('all')
const month = ref('')
const page = ref(1)
const periods = computed(() => (data.value?.periods ?? []).filter(p =>
  (frequency.value === 'all' || p.frequency === frequency.value)
  && (!month.value || (p.start.slice(0, 7) <= month.value && month.value <= p.end.slice(0, 7)))))
const filtered = computed(() => periods.value.filter(p => filter.value === 'all' || p.payStatus === filter.value))
const states = ['ABIERTO', 'REVISADO', 'CERRADO']
watch([filter, frequency, month], () => { page.value = 1 })
const search = ref('')
const area = ref('all')
const branch = ref('all')
const onlyPending = ref(false)
const workerPage = ref(1)
const workerId = ref('')
const current = computed(() => pay.value?.rows.find(r => r.id === workerId.value))
const branches = computed(() => [...new Set(pay.value?.rows.map(r => r.branch))].sort())
const areas = computed(() => [...new Set(pay.value?.rows.filter(r => branch.value === 'all' || r.branch === branch.value).map(r => r.area))].sort())
const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const rows = computed(() => {
  const term = normalize(search.value.trim())
  return (pay.value?.rows ?? []).filter(r => (!onlyPending.value || !r.confirmed)
    && (branch.value === 'all' || r.branch === branch.value) && (area.value === 'all' || r.area === area.value)
    && normalize([r.name, r.dni, r.position, r.area].join(' ')).includes(term))
    .map(r => ({ ...r, detail: r.amounts && r.confirmed ? breakdown(r.amounts) : null }))
})
const total = computed(() => summarize(pay.value?.rows ?? []))
const remaining = computed(() => (pay.value?.rows.length ?? 0) - total.value.count)
const monthly = computed(() => pay.value?.rows.filter(canUseMonthly).length ?? 0)
const history = ref(false)
const busy = ref(false)
const message = ref('')
const reason = ref('')
const action = ref('')
const actions: Record<string, string> = {
  monthly: 'Confirmar sueldos mensuales', review: 'Enviar a revisión', edit: 'Volver a preparación',
  close: 'Cerrar periodo', reopen: 'Reabrir periodo', save: 'Confirmar importes',
}
const descriptions: Record<string, string> = {
  monthly: 'Se usará el sueldo del mes completo sin ingresos adicionales ni descuentos para los trabajadores elegibles de todo el periodo, incluidos los que oculten los filtros. Puedes editar los importes antes de la revisión.',
  review: 'Los importes quedarán en revisión. Para corregir un importe vuelve a preparación.',
  edit: 'Se conservarán los importes y podrás modificarlos antes de volver a enviarlos a revisión.',
  close: 'Se guardará el desglose de toda la plantilla, se bloquearán los cambios de sueldo y tareo, y podrás publicar las boletas en PDF.',
  reopen: 'El periodo volverá a preparación. Deberás revisar los importes antes de cerrarlo nuevamente.',
}
function clearWorkers() {
  search.value = ''
  area.value = branch.value = 'all'
  onlyPending.value = false
}
watch(branch, () => { area.value = 'all' })
watch([search, branch, area, onlyPending], () => { workerPage.value = 1 })
watch(rows, list => { workerPage.value = Math.min(workerPage.value, Math.max(1, Math.ceil(list.length / 15))) })
watch(id, () => {
  clearWorkers()
  workerId.value = action.value = ''
  history.value = false
})
function ask(value: string) {
  action.value = value
  reason.value = message.value = ''
}
async function save(operation: string, extra: Record<string, unknown> = {}) {
  const p = pay.value
  if (!p || p.id !== id.value || busy.value) return
  busy.value = true
  message.value = ''
  try {
    await $fetch(endpoint, { method: 'POST', headers, body: {
      id: p.id, version: p.version, fingerprint: p.fingerprint, status: p.status, action: operation, reason: reason.value, ...extra,
    } })
    action.value = workerId.value = ''
    await refresh()
    toast.success(operation === 'save' ? 'Importes confirmados' : 'Periodo actualizado')
    if (!remaining.value) onlyPending.value = false
  }
  catch (e) { message.value = (e as { data?: { message?: string } }).data?.message ?? 'No se pudo guardar el cambio.' }
  finally { busy.value = false }
}
function saveWorker(amounts: Record<Concept, string>, note: string) {
  return save('save', { contract: workerId.value, amounts, note })
}
</script>

<template>
  <div class="min-w-0 space-y-6">
    <header class="flex flex-wrap items-center gap-3">
      <UiButton v-if="id" as-child variant="outline" size="icon"><NuxtLink to="/planillas/periodos-de-pago" aria-label="Volver a periodos"><ArrowLeftIcon /></NuxtLink></UiButton>
      <h1 class="mr-auto text-2xl font-semibold tracking-tight">{{ period ? range(period) : 'Periodos de pago' }}</h1>
      <UiButton variant="outline" :disabled="status === 'pending' || busy" @click="refresh()"><RefreshCwIcon :class="{ 'animate-spin': status === 'pending' }" /> Actualizar</UiButton>
      <UiButton v-if="pay && period" variant="outline" @click="history = true"><HistoryIcon /> Historial</UiButton>
    </header>
    <p v-if="error" role="alert">No se pudieron cargar los datos. Pulsa Actualizar para reintentar.</p>
    <UiSkeleton v-else-if="!data || status === 'pending'" class="h-52" />
    <template v-else-if="!id">
      <UiTabs v-if="data.periods.length" v-model="filter" class="min-w-0 gap-5">
        <UiTabsList variant="line" class="h-auto w-full flex-wrap justify-start border-b">
          <UiTabsTrigger v-for="key in ['all', ...states]" :key="key" :value="key" class="flex-none gap-2 sm:px-4">
            {{ payLabels[key] ?? 'Todos' }}
            <UiBadge variant="secondary">{{ periods.filter(p => key === 'all' || p.payStatus === key).length }}</UiBadge>
          </UiTabsTrigger>
        </UiTabsList>
        <div class="flex flex-wrap items-center gap-3">
          <UiInput v-model="month" type="month" class="w-auto" aria-label="Mes del periodo" />
          <UiSelect v-model="frequency">
            <UiSelectTrigger class="w-full sm:w-56" aria-label="Frecuencia"><UiSelectValue /></UiSelectTrigger>
            <UiSelectContent>
              <UiSelectItem value="all">Todas las frecuencias</UiSelectItem>
              <UiSelectItem v-for="f in frequencies" :key="f" :value="f">{{ f }}</UiSelectItem>
            </UiSelectContent>
          </UiSelect>
          <UiButton v-if="month || frequency !== 'all' || filter !== 'all'" variant="ghost" @click="month = ''; frequency = filter = 'all'">Limpiar filtros</UiButton>
        </div>
        <UiEmpty v-if="!filtered.length" class="border py-14"><UiEmptyTitle>No hay periodos con estos filtros</UiEmptyTitle></UiEmpty>
        <div v-else class="overflow-hidden rounded-xl border">
          <UiTable>
            <UiTableHeader><UiTableRow>
              <UiTableHead class="pl-4">Periodo</UiTableHead><UiTableHead>Trabajadores</UiTableHead>
              <UiTableHead>Importes confirmados</UiTableHead><UiTableHead class="text-right">Total a pagar</UiTableHead>
              <UiTableHead>Estado</UiTableHead><UiTableHead class="pr-4 text-right">Gestión</UiTableHead>
            </UiTableRow></UiTableHeader>
            <UiTableBody>
              <UiTableRow v-for="p in filtered.slice((page - 1) * 10, page * 10)" :key="p.id">
                <UiTableCell class="py-4 pl-4"><strong>{{ range(p) }}</strong><p class="text-muted-foreground">{{ p.frequency }}</p></UiTableCell>
                <UiTableCell>{{ p.workers }}</UiTableCell>
                <UiTableCell>
                  <span v-if="p.payStatus === 'CERRADO' && p.net === null">Cierre anterior</span>
                  <div v-else class="w-28 space-y-1">{{ p.confirmed }} de {{ p.workers }}<progress class="block h-1.5 w-full accent-primary" :value="p.confirmed" :max="p.workers || 1" aria-label="Importes confirmados" /></div>
                </UiTableCell>
                <UiTableCell class="text-right font-medium tabular-nums">{{ p.net === null ? '—' : money(p.net) }}</UiTableCell>
                <UiTableCell><UiBadge :variant="p.payStatus === 'CERRADO' ? 'secondary' : 'outline'">{{ payLabels[p.payStatus] }}</UiBadge></UiTableCell>
                <UiTableCell class="pr-4 text-right">
                  <UiButton as-child size="sm" variant="outline"><NuxtLink :to="{ path: '/planillas/periodos-de-pago', query: { periodo: p.id } }">{{ p.payStatus === 'ABIERTO' ? 'Preparar' : p.payStatus === 'REVISADO' ? 'Revisar' : 'Ver detalle' }} <ArrowRightIcon /></NuxtLink></UiButton>
                </UiTableCell>
              </UiTableRow>
            </UiTableBody>
          </UiTable>
        </div>
        <OrganizationListPagination v-model="page" :total="filtered.length" :page-size="10" />
      </UiTabs>
      <UiEmpty v-else class="border py-14">
        <UiEmptyTitle>Aún no hay periodos de pago</UiEmptyTitle>
        <UiEmptyDescription>Al cerrar el tareo se preparará el periodo con sus trabajadores y sueldos vigentes.</UiEmptyDescription>
      </UiEmpty>
    </template>
    <UiEmpty v-else-if="!period || !pay || pay.id !== id" class="border">
      <UiEmptyTitle>Este periodo no está disponible para la empresa seleccionada</UiEmptyTitle>
      <UiButton as-child variant="outline"><NuxtLink to="/planillas/periodos-de-pago">Ver periodos</NuxtLink></UiButton>
    </UiEmpty>
    <template v-else>
      <section class="overflow-hidden rounded-xl border">
        <div class="flex flex-wrap items-center gap-3 p-4">
          <div class="mr-auto space-y-1">
            <div class="flex items-center gap-2">
              <UiBadge variant="secondary">{{ payLabels[pay.status] }}</UiBadge>
              <span class="text-sm">{{ period.frequency }} · {{ pay.rows.length }} trabajadores</span>
            </div>
            <p v-if="pay.status === 'ABIERTO'" class="text-sm text-muted-foreground">
              {{ remaining ? 'Falta confirmar importes de ' + remaining + ' de ' + pay.rows.length + ' trabajadores.' : 'Todos los importes están confirmados. Envía el periodo a revisión.' }}
            </p>
            <p v-else-if="pay.status === 'REVISADO'" class="text-sm text-muted-foreground">Comprueba el desglose antes de cerrar. Para editar, vuelve a preparación.</p>
            <p v-else-if="remaining" class="text-sm text-muted-foreground">Cierre anterior sin desglose monetario. No se han estimado importes.</p>
            <p v-else class="text-sm text-muted-foreground">{{ period.published }} de {{ pay.rows.length }} boletas publicadas.</p>
          </div>
          <template v-if="pay.status === 'ABIERTO'">
            <UiButton v-if="monthly" variant="outline" @click="ask('monthly')">Confirmar {{ monthly }} sin ajustes</UiButton>
            <UiButton :disabled="!!remaining || !pay.rows.length" @click="ask('review')">Enviar a revisión <ArrowRightIcon /></UiButton>
          </template>
          <template v-else-if="pay.status === 'REVISADO'">
            <UiButton variant="outline" @click="ask('edit')">Volver a preparación</UiButton>
            <UiButton @click="ask('close')">Cerrar periodo</UiButton>
          </template>
          <template v-else>
            <UiButton v-if="!period.published" variant="outline" @click="ask('reopen')">Reabrir periodo</UiButton>
            <UiButton v-if="!remaining" as-child><NuxtLink :to="{ path: '/planillas/boletas', query: { periodo: id } }">Gestionar boletas</NuxtLink></UiButton>
          </template>
        </div>
        <div v-if="!remaining || total.count" class="grid grid-cols-2 gap-4 border-t bg-muted/30 p-4 md:grid-cols-4">
          <div v-for="item in [{ label: 'Sueldos base', amount: total.base }, { label: 'Ingresos adicionales', amount: total.income }, { label: 'Descuentos', amount: total.deductions }, { label: remaining ? 'Neto parcial confirmado' : 'Total a pagar', amount: total.net }]" :key="item.label">
            <p class="text-sm text-muted-foreground">{{ item.label }}</p>
            <strong class="text-lg tabular-nums">{{ money(item.amount) }}</strong>
          </div>
        </div>
      </section>
      <p v-if="pay.changed" role="alert" class="text-sm font-medium">Cambió el sueldo o el tareo. Revisa y confirma los importes de nuevo.</p>
      <div class="flex flex-wrap items-center gap-3">
        <UiInputGroup class="min-w-52 flex-1 sm:max-w-md">
          <UiInputGroupAddon><SearchIcon /></UiInputGroupAddon>
          <UiInputGroupInput v-model="search" placeholder="Buscar por nombre, DNI o cargo…" aria-label="Buscar trabajador" />
        </UiInputGroup>
        <UiSelect v-model="branch">
          <UiSelectTrigger aria-label="Sede" class="w-full sm:w-48"><UiSelectValue /></UiSelectTrigger>
          <UiSelectContent>
            <UiSelectItem value="all">Todas las sedes</UiSelectItem>
            <UiSelectItem v-for="s in branches" :key="s" :value="s">{{ s }}</UiSelectItem>
          </UiSelectContent>
        </UiSelect>
        <UiSelect v-model="area">
          <UiSelectTrigger aria-label="Área" class="w-full sm:w-48"><UiSelectValue /></UiSelectTrigger>
          <UiSelectContent>
            <UiSelectItem value="all">Todas las áreas</UiSelectItem>
            <UiSelectItem v-for="a in areas" :key="a" :value="a">{{ a }}</UiSelectItem>
          </UiSelectContent>
        </UiSelect>
        <label v-if="pay.status === 'ABIERTO'" class="flex items-center gap-2 text-sm"><UiCheckbox v-model="onlyPending" /> Solo pendientes</label>
        <UiButton v-if="search || area !== 'all' || branch !== 'all' || onlyPending" variant="ghost" @click="clearWorkers">Limpiar filtros</UiButton>
      </div>
      <UiEmpty v-if="!rows.length" class="border"><UiEmptyTitle>Sin coincidencias</UiEmptyTitle></UiEmpty>
      <div v-else class="overflow-hidden rounded-xl border">
        <UiTable>
          <UiTableHeader><UiTableRow>
            <UiTableHead class="pl-4">Trabajador</UiTableHead><UiTableHead>Jornada</UiTableHead>
            <UiTableHead class="text-right">Sueldo del periodo</UiTableHead><UiTableHead class="text-right">Ingresos adicionales</UiTableHead>
            <UiTableHead class="text-right">Descuentos</UiTableHead><UiTableHead class="text-right">Neto a pagar</UiTableHead>
            <UiTableHead class="pr-4 text-right">Detalle</UiTableHead>
          </UiTableRow></UiTableHeader>
          <UiTableBody>
            <UiTableRow v-for="r in rows.slice((workerPage - 1) * 15, workerPage * 15)" :key="r.id">
              <UiTableCell class="max-w-64 whitespace-normal py-4 pl-4">
                <strong>{{ r.name }}</strong><p class="text-muted-foreground">{{ r.dni }} · {{ r.area }} · {{ r.branch }}</p>
              </UiTableCell>
              <UiTableCell>{{ r.days }} días<p class="text-xs text-muted-foreground">{{ r.extra }} min extra · {{ r.absent }} faltas</p></UiTableCell>
              <UiTableCell class="text-right tabular-nums">{{ r.detail ? money(r.detail.base) : '—' }}</UiTableCell>
              <UiTableCell class="text-right tabular-nums">{{ r.detail ? money(r.detail.income) : '—' }}</UiTableCell>
              <UiTableCell class="text-right tabular-nums">{{ r.detail ? money(r.detail.deductions) : '—' }}</UiTableCell>
              <UiTableCell class="text-right font-semibold tabular-nums">
                <template v-if="r.detail">{{ money(r.detail.net) }}</template>
                <UiBadge v-else variant="outline">{{ pay.status === 'CERRADO' ? 'Sin registro' : 'Pendiente' }}</UiBadge>
              </UiTableCell>
              <UiTableCell class="pr-4 text-right">
                <UiButton size="sm" variant="outline" @click="message = ''; workerId = r.id">{{ pay.status !== 'ABIERTO' ? 'Ver detalle' : r.confirmed ? 'Editar' : 'Preparar' }}</UiButton>
                <UiButton v-if="pay.status === 'CERRADO' && r.detail" size="sm" as-child variant="link"><NuxtLink :to="{ path: '/planillas/boletas', query: { periodo: id, contrato: r.id } }">Boleta</NuxtLink></UiButton>
              </UiTableCell>
            </UiTableRow>
          </UiTableBody>
        </UiTable>
      </div>
      <OrganizationListPagination v-model="workerPage" :total="rows.length" :page-size="15" />
      <div class="flex flex-wrap gap-2">
        <UiButton as-child variant="outline"><NuxtLink :to="{ path: '/planillas/tareo', query: { periodo: id, vista: 'resumen' } }">Ver tareo</NuxtLink></UiButton>
        <UiButton as-child variant="outline"><NuxtLink to="/planillas/remuneraciones">Remuneraciones</NuxtLink></UiButton>
      </div>
      <PayrollPayWorker v-if="current" :key="current.id" :row="current" :editable="pay.status === 'ABIERTO'" :period="range(period)" :busy="busy" :error="message" @save="saveWorker" @close="workerId = ''" />
      <UiDialog v-model:open="history">
        <UiDialogScrollContent>
          <UiDialogHeader><UiDialogTitle>Historial del periodo</UiDialogTitle><UiDialogDescription>{{ range(period) }}</UiDialogDescription></UiDialogHeader>
          <p v-if="!pay.events.length">Aún no hay cambios registrados.</p>
          <article v-for="e in pay.events" :key="e.date" class="border-l-2 pl-3 text-sm">
            <strong>{{ payLabels[e.status] ?? e.status }}</strong> · {{ e.author }}<p>{{ limaTime(e.date) }}</p><p class="wrap-anywhere">{{ e.reason }}</p>
          </article>
        </UiDialogScrollContent>
      </UiDialog>
      <UiDialog :open="!!action" @update:open="v => { if (!busy && !v) action = '' }">
        <UiDialogScrollContent>
          <UiDialogHeader>
            <UiDialogTitle>{{ actions[action] }}</UiDialogTitle>
            <UiDialogDescription>{{ range(period) }} · {{ action === 'monthly' ? monthly : pay.rows.length }} trabajadores</UiDialogDescription>
          </UiDialogHeader>
          <p class="text-sm">{{ descriptions[action] }}</p>
          <strong v-if="action === 'review' || action === 'close'">Total a pagar · {{ money(total.net) }}</strong>
          <UiField v-if="action === 'reopen'"><UiFieldLabel for="reason">Motivo de reapertura</UiFieldLabel><UiTextarea id="reason" v-model="reason" maxlength="500" /></UiField>
          <UiFieldError v-if="message">{{ message }}</UiFieldError>
          <UiDialogFooter>
            <UiButton variant="outline" :disabled="busy" @click="action = ''">Cancelar</UiButton>
            <UiButton :disabled="busy || (action === 'reopen' && !reason.trim())" @click="save(action)">{{ actions[action] }}</UiButton>
          </UiDialogFooter>
        </UiDialogScrollContent>
      </UiDialog>
    </template>
  </div>
</template>
