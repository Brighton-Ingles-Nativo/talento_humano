<script setup lang="ts">
import { CalendarPlusIcon, DownloadIcon, RefreshCwIcon, ArrowUpRightIcon, LockIcon, CircleCheckIcon, ClockIcon } from '@lucide/vue'
import { useIntervalFn } from '@vueuse/core'
import { toast } from 'vue-sonner'
import { displayDate, frequencies, periodDates, type TimesheetIssue } from '#shared/utils/tareo'
import { prettyMinutes } from '#shared/utils/attendance'
import { limaTime } from '#shared/utils/interviews'
import { exportTareo } from '~/utils/tareoExcel'

const props = defineProps<{ companyId: string }>()
const { activeCompany } = useCompanies()
const { token } = useAuth()
const route = useRoute()
const endpoint = `/api/rrhh/planillas/tareo/${props.companyId}` as const
const headers = { authorization: 'Bearer ' + token.value }
const id = ref(typeof route.query.periodo === 'string' ? route.query.periodo : '')
const { data, status, error, refresh } = useFetch(endpoint, { headers, server: false, query: { id } })
const tab = ref(id.value && !route.query.origen && route.query.vista !== 'resumen' ? 'issues' : 'summary')
const date = ref(limaTime(new Date()).slice(0, 10))
const frequency = ref('Quincenal')
const range = computed(() => periodDates(date.value, frequency.value))
const period = computed(() => data.value?.periods.find(p => p.id === data.value?.selected))
const closed = computed(() => period.value?.status === 'CERRADO')
const editable = computed(() => period.value?.status === 'ABIERTO' && !data.value?.events.some(e => e.action === 'CERRAR'))
const sameDates = computed(() => range.value?.start === period.value?.start && range.value?.end === period.value?.end)
const state = computed(() => data.value?.changed ? 'REQUIERE VALIDACIÓN' : period.value?.status ?? '')
const report = computed(() => data.value?.report)
const blockers = computed(() => report.value?.issues.filter(i => !i.resolved) ?? [])
const checks = computed(() => data.value?.conditions)
const waiting = computed(() => checks.value && (!checks.value.ended || checks.value.unfinished > 0))
const earliest = computed(() => checks.value ? displayDate(checks.value.earliest.slice(0, 10)) + ' a las ' + checks.value.earliest.slice(11) : '')
const requirements = computed(() => {
  const c = checks.value
  if (!c) return []
  return [
    { met: !!c.workers, title: 'Contratos vigentes', detail: c.workers + ' trabajadores' },
    { met: c.ended, title: 'Periodo terminado', detail: c.ended ? 'Finalizado' : 'Hasta el ' + displayDate(period.value!.end) + ' inclusive' },
    { met: !c.unfinished, title: 'Turnos terminados', detail: c.unfinished ? c.unfinished + ' pendientes de finalizar' : 'Todos finalizados' },
    { met: !c.pending, title: 'Incidencias resueltas', detail: c.pending ? c.pending + ' pendientes de revisión' : 'Sin pendientes' },
  ]
})
const steps = ['Comprobar requisitos', 'Validar', 'Aprobar', 'Cerrar', 'Periodos de pago']
const step = computed(() => closed.value ? 4 : !checks.value?.ready ? 0
  : state.value === 'APROBADO' ? 3 : state.value === 'VALIDADO' ? 2 : 1)
function guidance(message: string) {
  if (message === 'Falta sin justificar') return 'Si trabajó, registra sus horas en Asistencia. Si faltó, confirma la falta o registra su justificación.'
  if (message.startsWith('Tiempo adicional')) return 'Solicita las horas extras en Asistencia o excluye el tiempo adicional indicando el motivo.'
  if (message.includes('pendiente de aprobación')) return 'Abre la solicitud en Asistencia y apruébala o recházala.'
  if (message.startsWith('Salida anticipada')) return 'Comprueba la hora de salida antes de confirmarla o corregirla.'
  if (message === 'Sin horario asignado') return 'Asigna el horario del trabajador desde Programación para esta fecha.'
  return 'Revisa el turno y corrige las marcaciones de esta jornada en Asistencia.'
}
const search = ref('')
const branch = ref('*')
const area = ref('*')
const page = ref(1)
const busy = ref(false)
const reason = ref('')
const message = ref('')
const action = ref(route.query.nuevo === '1' ? 'ABRIR' : '')
useIntervalFn(() => {
  if (!closed.value && waiting.value && !action.value && status.value === 'success' && checks.value
    && limaTime(new Date()) >= checks.value.earliest) refresh()
}, 30000)
const issue = ref<TimesheetIssue>()
const showResolved = ref(false)
const labels: Record<string, string> = {
  EDITAR: 'Editar fechas', ELIMINAR: 'Eliminar periodo',
  ABRIR: 'Abrir periodo', VALIDAR: 'Validar', APROBAR: 'Aprobar', CERRAR: 'Cerrar periodo', REABRIR: 'Reabrir periodo', REVISAR: 'Revisar incidencia',
}
const next = computed(() => closed.value ? 'REABRIR' : state.value === 'APROBADO' ? 'CERRAR' : state.value === 'VALIDADO' ? 'APROBAR' : 'VALIDAR')
const caption = (p: { start: string, end: string }) => displayDate(p.start) + ' – ' + displayDate(p.end)
const all = computed(() => report.value?.rows ?? [])
const branches = computed(() => [...new Set(all.value.map(r => r.branch))])
const areas = computed(() => [...new Set(all.value.filter(r => branch.value === '*' || branch.value === r.branch).map(r => r.area))])
const rows = computed(() => all.value.filter(r => (branch.value === '*' || r.branch === branch.value)
  && (area.value === '*' || r.area === area.value)
  && [r.name, r.dni, r.position].some(v => v.toLowerCase().includes(search.value.trim().toLowerCase())))
  .sort((a, b) => a.name.localeCompare(b.name)))
const selectedIds = computed(() => new Set(rows.value.map(r => r.id)))
const issues = computed(() => report.value?.issues.filter(i => selectedIds.value.has(i.contractId)) ?? [])
const shown = computed(() => issues.value.filter(i => showResolved.value || !i.resolved))
const offset = computed(() => (page.value - 1) * 15)
const totals = computed(() => [
  ['Trabajadores', rows.value.length],
  ['Días trabajados', rows.value.reduce((n, r) => n + r.days, 0)],
  ['Horas ordinarias', prettyMinutes(rows.value.reduce((n, r) => n + r.ordinary, 0))],
  ['Extras aprobadas', prettyMinutes(rows.value.reduce((n, r) => n + r.extra, 0))],
])
watch([tab, search, area, branch, showResolved], () => { page.value = 1 })
watch(branch, () => { area.value = '*' })
function resetFilters() {
  branch.value = area.value = '*'
  search.value = ''
  page.value = 1
}
function select(value: string) {
  resetFilters()
  id.value = value
  tab.value = 'summary'
}
function promptAction(key: string, item?: TimesheetIssue) {
  if (key === 'EDITAR' && period.value) {
    frequency.value = period.value.frequency
    date.value = period.value.start
  }
  if (key === 'ABRIR') date.value = limaTime(new Date()).slice(0, 10)
  action.value = key
  issue.value = item
  reason.value = message.value = ''
}
async function submit() {
  if (busy.value) return
  busy.value = true
  message.value = ''
  try {
    const result = await $fetch(endpoint, {
      headers, method: 'POST', body: {
        action: action.value, id: period.value?.id, version: period.value?.version,
        date: date.value, frequency: frequency.value, reason: reason.value,
        fingerprint: report.value?.fingerprint, key: issue.value?.key,
      },
    })
    if (action.value === 'ELIMINAR') {
      if (id.value) {
        select('')
        await navigateTo('/planillas/tareo', { replace: true })
      }
      else {
        resetFilters()
        tab.value = 'summary'
        await refresh()
      }
    }
    else if (action.value === 'ABRIR') select(result.id)
    else {
      await refresh()
      if (action.value !== 'REVISAR' || !blockers.value.length) tab.value = 'summary'
      page.value = 1
    }
    toast.success(action.value === 'ELIMINAR' ? 'Periodo eliminado. Las marcaciones se conservaron.' : 'Tareo actualizado')
    action.value = ''
  }
  catch (e) {
    message.value = (e as { data?: { message?: string } }).data?.message ?? 'No se pudo actualizar el tareo.'
  }
  finally { busy.value = false }
}
async function download() {
  if (!period.value || !activeCompany.value || busy.value) return
  busy.value = true
  try {
    const p = period.value
    const buffer = await exportTareo(rows.value, issues.value, caption(p), state.value, activeCompany.value.legalName)
    const a = document.createElement('a')
    const url = URL.createObjectURL(new Blob([buffer]))
    a.href = url
    a.download = 'Tareo-' + p.start + '-' + p.end + '.xlsx'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
  catch { toast.error('No se pudo generar el archivo.') }
  finally { busy.value = false }
}
</script>

<template>
  <div class="min-w-0 space-y-5">
    <header class="flex flex-wrap items-center gap-2">
      <h1 class="mr-auto text-2xl font-semibold tracking-tight">Tareo</h1>
      <UiButton variant="outline" size="icon" aria-label="Actualizar" :disabled="status === 'pending'" @click="refresh()"><RefreshCwIcon /></UiButton>
      <UiButton v-if="period" variant="outline" :disabled="!rows.length || busy" @click="download"><DownloadIcon /> Exportar Excel</UiButton>
      <UiButton v-if="period" variant="outline" @click="promptAction('ABRIR')"><CalendarPlusIcon /> Nuevo periodo</UiButton>
    </header>
    <UiSkeleton v-if="status === 'pending' || status === 'idle'" class="h-52" />
    <UiEmpty v-else-if="error"><UiEmptyTitle>No se pudo cargar el periodo</UiEmptyTitle><UiButton @click="id ? select('') : refresh()">Volver a cargar</UiButton></UiEmpty>
    <UiEmpty v-else-if="!period" class="border">
      <UiEmptyTitle>Abre tu primer periodo de tareo</UiEmptyTitle>
      <UiEmptyDescription>Elige una semana, quincena o mes para consolidar la asistencia de los trabajadores contratados.</UiEmptyDescription>
      <UiButton @click="promptAction('ABRIR')">Elegir fechas</UiButton>
    </UiEmpty>
    <template v-else>
      <div class="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4">
        <UiSelect :model-value="period.id" @update:model-value="select(String($event))">
          <UiSelectTrigger aria-label="Periodo"><UiSelectValue /></UiSelectTrigger>
          <UiSelectContent><UiSelectItem v-for="p in data?.periods" :key="p.id" :value="p.id">{{ caption(p) }} · {{ p.frequency }}</UiSelectItem></UiSelectContent>
        </UiSelect>
        <UiBadge variant="secondary"><LockIcon v-if="closed" /> {{ state }}</UiBadge>
        <template v-if="editable">
          <UiButton class="ml-auto" variant="outline" @click="promptAction('EDITAR')">Editar fechas</UiButton>
          <UiButton variant="ghost" class="text-destructive" @click="promptAction('ELIMINAR')">Eliminar periodo</UiButton>
        </template>
        <UiButton v-if="closed" class="ml-auto" variant="outline" @click="promptAction('REABRIR')">Reabrir periodo</UiButton>
      </div>
      <p v-if="data?.changed" role="alert">La asistencia cambió después de la validación. Revisa el consolidado y vuelve a validarlo.</p>
      <section class="space-y-4 rounded-xl border bg-card p-4">
        <ol class="grid gap-2 text-sm sm:grid-cols-5">
          <li v-for="(label, n) in steps" :key="label" class="flex items-center gap-2" :aria-current="step === n ? 'step' : undefined" :class="step === n ? 'font-semibold' : 'text-muted-foreground'">
            <span class="grid size-6 shrink-0 place-items-center rounded-full text-xs" :class="n < step ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : n === step ? 'bg-primary text-primary-foreground' : 'bg-muted'">{{ n < step ? '✓' : n + 1 }}</span>
            {{ label }}
          </li>
        </ol>
        <div v-if="!closed" class="space-y-3 border-t pt-4">
          <h2 class="font-semibold">Condiciones para validar el tareo</h2>
          <ul class="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            <li v-for="item in requirements" :key="item.title" class="flex items-start gap-2 rounded-lg border p-3 text-sm">
              <CircleCheckIcon v-if="item.met" class="mt-0.5 size-4 shrink-0 text-emerald-600" aria-label="Cumplido" />
              <ClockIcon v-else class="mt-0.5 size-4 shrink-0 text-amber-600" aria-label="Pendiente" />
              <div><strong>{{ item.title }}</strong><p class="text-muted-foreground">{{ item.detail }}</p></div>
            </li>
          </ul>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <div class="min-w-56 flex-1 space-y-1 text-sm">
            <p v-if="closed">Tareo cerrado. Ya puedes consultar los sueldos y jornadas de este periodo.</p>
            <template v-else>
              <p v-if="!all.length">No hay contratos vigentes en estas fechas. Revisa el periodo seleccionado.</p>
              <p v-else-if="blockers.length"><strong>Quedan {{ blockers.length }} incidencias.</strong> Revisa las jornadas pendientes antes de validar.</p>
              <p v-else-if="step === 0">No hay incidencias que corregir por ahora. Sigue registrando las asistencias del periodo.</p>
              <p v-else-if="step === 1">Comprueba los días y horas del consolidado. Si coinciden con la asistencia, valida el periodo.</p>
              <p v-else-if="step === 2">El tareo está validado. Aprueba el consolidado para habilitar el cierre.</p>
              <p v-else>El tareo está aprobado. Ciérralo para habilitar este periodo en Periodos de pago.</p>
              <p v-if="waiting && all.length" class="font-medium">Podrás validar desde el {{ earliest }} (Lima) si no quedan incidencias.</p>
            </template>
          </div>
          <UiButton v-if="closed" as-child><NuxtLink :to="{ path: '/planillas/periodos-de-pago', query: { periodo: period.id } }">Ver periodo de pago</NuxtLink></UiButton>
          <UiButton v-else-if="blockers.length && (tab !== 'issues' || !shown.length)" @click="resetFilters(); tab = 'issues'">Revisar incidencias</UiButton>
          <UiButton v-else-if="step > 0" @click="promptAction(next)">{{ labels[next] }}</UiButton>
          <UiButton v-else-if="!blockers.length && all.length" disabled><LockIcon /> Validar tareo</UiButton>
        </div>
      </section>
      <UiTabs v-model="tab" class="min-w-0 gap-4">
        <UiTabsList class="h-auto flex-wrap">
          <UiTabsTrigger value="summary">Consolidado</UiTabsTrigger>
          <UiTabsTrigger value="issues">Incidencias <UiBadge v-if="blockers.length" variant="secondary">{{ blockers.length }}</UiBadge></UiTabsTrigger>
          <UiTabsTrigger value="periods">Periodos</UiTabsTrigger>
        </UiTabsList>
        <div v-if="tab !== 'periods'" class="flex flex-wrap items-center gap-2">
          <UiInput v-model="search" class="min-w-48 flex-1" placeholder="Buscar trabajador, DNI o cargo" aria-label="Buscar trabajador" />
          <UiSelect v-model="branch">
            <UiSelectTrigger aria-label="Sede"><UiSelectValue /></UiSelectTrigger>
            <UiSelectContent><UiSelectItem value="*">Todas las sedes</UiSelectItem><UiSelectItem v-for="b in branches" :key="b" :value="b">{{ b }}</UiSelectItem></UiSelectContent>
          </UiSelect>
          <UiSelect v-model="area">
            <UiSelectTrigger aria-label="Área"><UiSelectValue /></UiSelectTrigger>
            <UiSelectContent><UiSelectItem value="*">Todas las áreas</UiSelectItem><UiSelectItem v-for="a in areas" :key="a" :value="a">{{ a }}</UiSelectItem></UiSelectContent>
          </UiSelect>
          <UiButton variant="ghost" @click="resetFilters">Limpiar</UiButton>
        </div>
        <UiTabsContent value="summary" class="min-w-0 space-y-4">
          <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <UiCard v-for="[title, count] in totals" :key="title" class="py-4">
              <UiCardContent><p class="text-sm text-muted-foreground">{{ title }}</p><strong class="text-xl tabular-nums">{{ count }}</strong></UiCardContent>
            </UiCard>
          </div>
          <div class="overflow-hidden rounded-xl border">
            <UiTable>
              <UiTableHeader><UiTableRow>
                <UiTableHead class="sticky left-0 bg-background pl-4">Trabajador</UiTableHead>
                <UiTableHead v-for="h in ['Días trabajados', 'Ordinarias', 'Extras aprobadas', 'Faltas', 'Tardanzas', 'Permisos', 'Vacaciones', 'Descansos médicos', 'Feriados', 'No laborables', 'Descansos']" :key="h" class="text-center">{{ h }}</UiTableHead>
              </UiTableRow></UiTableHeader>
              <UiTableBody>
                <UiTableRow v-for="r in rows.slice(offset, offset + 15)" :key="r.id" class="text-center tabular-nums">
                  <UiTableCell class="sticky left-0 bg-background pl-4 text-left"><strong>{{ r.name }}</strong><p class="text-xs text-muted-foreground">{{ r.dni }} · {{ r.branch }} · {{ r.area }}</p></UiTableCell>
                  <UiTableCell>{{ r.days }}</UiTableCell><UiTableCell>{{ prettyMinutes(r.ordinary) }}</UiTableCell><UiTableCell>{{ prettyMinutes(r.extra) }}</UiTableCell>
                  <UiTableCell :class="r.absent > 0 && 'text-destructive'">{{ r.absent }}</UiTableCell>
                  <UiTableCell>{{ r.late }} <span v-if="r.late" class="text-muted-foreground">· {{ r.lateMinutes }} min</span></UiTableCell>
                  <UiTableCell>{{ r.permits }}</UiTableCell><UiTableCell>{{ r.vacations ?? 0 }}</UiTableCell><UiTableCell>{{ r.medical }}</UiTableCell><UiTableCell>{{ r.holidays }}</UiTableCell><UiTableCell>{{ r.nonWorking }}</UiTableCell><UiTableCell>{{ r.rest }}</UiTableCell>
                </UiTableRow>
              </UiTableBody>
            </UiTable>
            <UiEmpty v-if="!rows.length"><UiEmptyTitle>Sin trabajadores para esta selección</UiEmptyTitle></UiEmpty>
          </div>
          <p class="text-xs text-muted-foreground">Los días trabajados y las horas se calculan con jornadas completas y turno asignado. Los permisos y descansos se cuentan en días. Excel incluye solo los trabajadores filtrados.</p>
          <OrganizationListPagination v-model="page" :total="rows.length" :page-size="15" />
        </UiTabsContent>
        <UiTabsContent value="issues" class="space-y-3">
          <div class="flex items-center gap-2"><UiCheckbox id="resolved" v-model="showResolved" /><UiLabel for="resolved">Incluir decisiones registradas</UiLabel></div>
          <UiEmpty v-if="!shown.length" class="border"><UiEmptyTitle>Sin incidencias pendientes para esta selección</UiEmptyTitle></UiEmpty>
          <article v-for="i in shown.slice(offset, offset + 15)" :key="i.key" class="flex flex-wrap items-center gap-3 rounded-xl border p-4 text-sm">
            <div class="mr-auto min-w-56 flex-1">
              <strong>{{ i.name }}</strong> · {{ displayDate(i.date) }}
              <template v-if="i.missing">
                <p class="font-medium text-destructive">Sin registrar · {{ i.missing }}</p>
                <p>{{ i.marked }}</p>
                <p class="mt-1 text-muted-foreground">Confirma la hora real, completa la marcación e indica el motivo de la corrección.</p>
              </template>
              <template v-else>
                <p>{{ i.message }}</p>
                <p v-if="!i.resolved" class="mt-1 text-muted-foreground">{{ guidance(i.message) }}</p>
              </template>
            </div>
            <UiBadge v-if="i.resolved" variant="secondary">Revisada</UiBadge>
            <template v-else>
              <UiButton v-if="i.decision" size="sm" variant="outline" @click="promptAction('REVISAR', i)">{{ i.decision }}</UiButton>
              <UiButton v-if="i.message === 'Sin horario asignado'" size="sm" as-child><NuxtLink to="/planillas/horarios">Horarios <ArrowUpRightIcon /></NuxtLink></UiButton>
              <UiButton v-else size="sm" as-child>
                <NuxtLink :to="{ path: '/planillas/asistencia', query: { fecha: i.date, contrato: i.contractId, tareo: period.id, corregir: i.missing ? 'marcas' : undefined } }">
                  {{ i.missing ? 'Registrar ' + i.missing : i.message.includes('pendiente de aprobación') ? 'Revisar solicitud' : 'Ver asistencia' }} <ArrowUpRightIcon />
                </NuxtLink>
              </UiButton>
            </template>
          </article>
          <OrganizationListPagination v-model="page" :total="shown.length" :page-size="15" />
        </UiTabsContent>
        <UiTabsContent value="periods" class="grid items-start gap-4 lg:grid-cols-2">
          <UiCard>
            <UiCardHeader><UiCardTitle>Periodos de tareo</UiCardTitle></UiCardHeader>
            <UiCardContent class="space-y-2">
              <UiButton v-for="p in data?.periods" :key="p.id" :variant="p.id === period.id ? 'secondary' : 'ghost'" class="h-auto w-full flex-wrap justify-between py-3" @click="select(p.id)">
                {{ caption(p) }} <UiBadge variant="outline">{{ p.id === period.id ? state : p.status }}</UiBadge>
              </UiButton>
            </UiCardContent>
          </UiCard>
          <UiCard>
            <UiCardHeader><UiCardTitle>Historial del periodo</UiCardTitle><UiCardDescription>{{ caption(period) }}</UiCardDescription></UiCardHeader>
            <UiCardContent class="space-y-3">
              <article v-for="(event, index) in data?.events" :key="index" class="border-l-2 pl-3 text-sm">
                <strong>{{ labels[event.action] }}</strong> · {{ event.author.name }}
                <p class="text-muted-foreground">{{ limaTime(event.createdAt) }}</p>
                <p class="wrap-anywhere">{{ event.reason }}</p>
              </article>
            </UiCardContent>
          </UiCard>
        </UiTabsContent>
      </UiTabs>
    </template>
    <UiDialog :open="!!action" @update:open="v => { if (!v && !busy) action = '' }">
      <UiDialogScrollContent>
        <UiDialogHeader>
          <UiDialogTitle>{{ issue?.decision || labels[action] }}</UiDialogTitle>
          <UiDialogDescription>{{ action === 'ABRIR' ? 'Selecciona una fecha dentro del periodo que quieres abrir.' : issue ? issue.name + ' · ' + displayDate(issue.date) + ' · ' + issue.message : period ? caption(period) + ' · Todos los trabajadores de la empresa' : '' }}</UiDialogDescription>
        </UiDialogHeader>
        <form class="space-y-4" @submit.prevent="submit">
          <p v-if="action === 'ELIMINAR'" class="text-sm">Se eliminarán el periodo y su historial de revisión. Se conservarán las marcaciones, horarios y solicitudes de asistencia. Esta acción no se puede deshacer.</p>
          <template v-if="action === 'ABRIR' || action === 'EDITAR'">
            <p v-if="action === 'EDITAR'" class="text-sm">Elige una fecha de la semana, quincena o mes correcto. Se recalculará el tareo con las marcaciones existentes.</p>
            <UiField>
              <UiFieldLabel for="frequency">Frecuencia</UiFieldLabel>
              <UiSelect v-model="frequency"><UiSelectTrigger id="frequency" class="w-full"><UiSelectValue /></UiSelectTrigger>
                <UiSelectContent><UiSelectItem v-for="f in frequencies" :key="f" :value="f">{{ f }}</UiSelectItem></UiSelectContent>
              </UiSelect>
            </UiField>
            <UiField><UiFieldLabel for="period-day">Fecha de referencia</UiFieldLabel><UiInput id="period-day" v-model="date" type="date" required /></UiField>
            <p v-if="range" class="rounded-lg bg-muted p-3 text-center font-semibold">{{ caption(range) }}</p>
          </template>
          <p v-if="action === 'VALIDAR'" class="text-sm">Confirma que revisaste los días, horas y faltas de todos los trabajadores. Si cambia la asistencia tendrás que validar otra vez.</p>
          <p v-if="action === 'APROBAR'" class="text-sm">Autoriza el consolidado validado. Aún tendrás que cerrar el tareo para habilitar el periodo de pago.</p>
          <p v-if="action === 'CERRAR'" class="text-sm">Se bloquearán los cambios de asistencia y programación para estas fechas. El tareo quedará disponible en Periodos de pago.</p>
          <p v-if="action === 'REABRIR'" class="text-sm">Se habilitarán los cambios y será necesario volver a validar y aprobar el periodo.</p>
          <UiField v-if="action === 'REABRIR' || action === 'REVISAR'">
            <UiFieldLabel for="period-reason">Motivo</UiFieldLabel><UiTextarea id="period-reason" v-model="reason" maxlength="500" required />
          </UiField>
          <UiFieldError v-if="message">{{ message }}</UiFieldError>
          <UiDialogFooter>
            <UiButton type="button" variant="outline" :disabled="busy" @click="action = ''">Cancelar</UiButton>
            <UiButton type="submit" :variant="action === 'ELIMINAR' ? 'destructive' : 'default'" :disabled="busy || (action === 'EDITAR' && (!range || sameDates))">{{ action === 'EDITAR' ? 'Guardar fechas' : issue?.decision || labels[action] }}</UiButton>
          </UiDialogFooter>
        </form>
      </UiDialogScrollContent>
    </UiDialog>
  </div>
</template>
