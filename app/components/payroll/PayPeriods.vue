<script setup lang="ts">
import { RefreshCwIcon, HistoryIcon, LockIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { displayDate } from '#shared/utils/tareo'
import { moveDay } from '#shared/utils/schedules'
import { soles, nextPayAction } from '#shared/utils/payroll'
import { prettyMinutes } from '#shared/utils/attendance'
import { limaTime } from '#shared/utils/interviews'

const props = defineProps<{ companyId: string }>()
const { token } = useAuth()
const headers = { authorization: 'Bearer ' + token.value }
const endpoint = `/api/rrhh/planillas/payroll/${props.companyId}/periods` as const
const route = useRoute()
const id = ref(typeof route.query.periodo === 'string' ? route.query.periodo : '')
const today = () => limaTime(new Date()).slice(0, 10)
const { data, error, refresh, status } = useFetch(endpoint, { headers, query: { id }, server: false })
const pay = computed(() => data.value?.selected)
const period = computed(() => data.value?.periods.find(p => p.id === pay.value?.id))
const search = ref('')
const page = ref(1)
const open = ref(false)
const history = ref(false)
const reason = ref('')
const message = ref('')
const busy = ref(false)
const labels: Record<string, string> = {
  DISPONIBLE: 'Abre el periodo para trabajar con los datos del tareo cerrado.',
  ABIERTO: 'Procesar consolida las jornadas y los sueldos vigentes para su revisión.',
  PROCESADO: 'Comprueba los sueldos, sus cambios de vigencia y los días trabajados antes de confirmar.',
  REVISADO: 'Cerrar guardará los datos revisados y bloqueará cambios salariales y la reapertura del tareo.',
  CERRADO: 'Reabrir habilitará las correcciones. Tendrás que procesar y revisar el periodo de nuevo.',
}
const rows = computed(() => pay.value?.rows.filter(r =>
  [r.name, r.dni, r.branch, r.area, r.position].some(s => s.toLowerCase().includes(search.value.trim().toLowerCase()))) ?? [])
watch([search, id], () => { page.value = 1 })
watch(id, () => { search.value = '' })
async function submit() {
  const p = pay.value
  if (!p || busy.value) return
  busy.value = true
  message.value = ''
  try {
    await $fetch(endpoint, { method: 'POST', headers, body: {
      id: p.id, version: p.version, status: p.status, fingerprint: p.fingerprint, reason: reason.value,
    } })
    open.value = false
    await refresh()
    toast.success('Periodo actualizado')
  }
  catch (e) { message.value = (e as { data?: { message?: string } }).data?.message ?? 'No se pudo actualizar el periodo.' }
  finally { busy.value = false }
}
</script>

<template>
  <div class="min-w-0 space-y-5">
    <header class="flex flex-wrap items-center gap-2">
      <h1 class="mr-auto text-2xl font-semibold tracking-tight">Periodos de pago</h1>
      <UiButton variant="outline" size="icon" aria-label="Actualizar" @click="refresh()"><RefreshCwIcon /></UiButton>
      <UiButton as-child variant="outline"><NuxtLink to="/planillas/remuneraciones">Remuneraciones</NuxtLink></UiButton>
    </header>
    <p v-if="error" role="alert">No se pudo cargar el periodo.</p>
    <UiSkeleton v-else-if="status === 'pending' || !data" class="h-52" />
    <UiEmpty v-else-if="!pay && !data.pending.length" class="border">
      <UiEmptyTitle>Prepara el primer periodo de pago</UiEmptyTitle>
      <UiEmptyDescription>Elige las fechas del tareo, revisa las asistencias y cierra el periodo. Aquí aparecerán los trabajadores con sus sueldos y jornadas.</UiEmptyDescription>
      <UiButton as-child><NuxtLink to="/planillas/tareo?nuevo=1">Abrir un tareo</NuxtLink></UiButton>
    </UiEmpty>
    <section v-if="data?.pending.length" class="space-y-3 rounded-xl border p-4">
      <h2 class="font-semibold">Tareos pendientes de cierre</h2>
      <article v-for="p in data.pending" :key="p.id" class="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
        <div class="space-y-1">
          <strong>{{ displayDate(p.start) }} – {{ displayDate(p.end) }}</strong>
          <UiBadge variant="secondary" class="ml-2">{{ p.status }}</UiBadge>
          <p v-if="p.end >= today()" class="text-sm text-muted-foreground">Puedes revisar las asistencias ahora. La validación se habilitará desde el {{ displayDate(moveDay(p.end, 1)) }}, cuando terminen los turnos.</p>
          <p v-else class="text-sm text-muted-foreground">Resuelve las incidencias y completa la validación, aprobación y cierre para habilitar el pago.</p>
        </div>
        <UiButton as-child><NuxtLink :to="{ path: '/planillas/tareo', query: { periodo: p.id, origen: 'pago' } }">Continuar tareo</NuxtLink></UiButton>
      </article>
      <UiButton as-child variant="outline"><NuxtLink to="/planillas/tareo?nuevo=1">Abrir otro tareo</NuxtLink></UiButton>
    </section>
    <template v-if="pay && period && data && status === 'success'">
      <UiCard class="gap-3">
        <UiCardContent class="space-y-3">
          <div class="flex flex-wrap items-center gap-2">
            <UiSelect :model-value="pay.id" @update:model-value="id = String($event)">
              <UiSelectTrigger aria-label="Tareo cerrado"><UiSelectValue /></UiSelectTrigger>
              <UiSelectContent><UiSelectItem v-for="p in data.periods" :key="p.id" :value="p.id">{{ displayDate(p.start) }} – {{ displayDate(p.end) }} · {{ p.frequency }}</UiSelectItem></UiSelectContent>
            </UiSelect>
            <UiBadge variant="secondary"><LockIcon v-if="pay.status === 'CERRADO'" />{{ pay.status }}</UiBadge>
            <UiButton class="ml-auto" variant="outline" @click="history = true"><HistoryIcon /> Historial</UiButton>
            <UiButton @click="reason = ''; message = ''; open = true">{{ nextPayAction[pay.status] }}</UiButton>
          </div>
          <p v-if="pay.changed" role="alert" class="text-sm font-medium">Cambió el sueldo o el tareo. Vuelve a procesar el periodo.</p>
          <p class="text-sm text-muted-foreground">{{ labels[pay.status] }}</p>
        </UiCardContent>
      </UiCard>
      <div class="flex flex-wrap items-center gap-3">
        <UiInput v-model="search" class="min-w-48 flex-1" placeholder="Nombre, DNI, sede, área o cargo" aria-label="Buscar trabajador" />
        <span class="text-sm">{{ rows.length }} de {{ pay.rows.length }} trabajadores</span>
        <UiButton variant="outline" as-child><NuxtLink :to="{ path: '/planillas/tareo', query: { periodo: period.id, vista: 'resumen' } }">Ver tareo</NuxtLink></UiButton>
      </div>
      <div class="overflow-hidden rounded-xl border">
        <UiTable>
          <UiTableHeader><UiTableRow>
            <UiTableHead class="pl-4">Trabajador</UiTableHead><UiTableHead>Sueldo mensual y vigencia</UiTableHead>
            <UiTableHead>Días trabajados</UiTableHead><UiTableHead>Ordinarias</UiTableHead><UiTableHead>Extras aprobadas</UiTableHead>
            <UiTableHead>Faltas</UiTableHead><UiTableHead>Tardanzas</UiTableHead><UiTableHead>Permisos</UiTableHead><UiTableHead>Descanso médico</UiTableHead>
          </UiTableRow></UiTableHeader>
          <UiTableBody>
            <UiTableRow v-for="r in rows.slice((page - 1) * 15, page * 15)" :key="r.id">
              <UiTableCell class="pl-4"><strong>{{ r.name }}</strong><p class="text-xs text-muted-foreground">{{ r.dni }} · {{ r.branch }} · {{ r.area }}</p></UiTableCell>
              <UiTableCell>
                <div v-for="s in r.salaries" :key="s.from" class="py-1"><strong>{{ soles(s.amount) }}</strong><p class="text-xs text-muted-foreground">{{ displayDate(s.from) }} – {{ displayDate(s.until) }}</p></div>
              </UiTableCell>
              <UiTableCell>{{ r.days }}</UiTableCell><UiTableCell>{{ prettyMinutes(r.ordinary) }}</UiTableCell><UiTableCell>{{ prettyMinutes(r.extra) }}</UiTableCell>
              <UiTableCell>{{ r.absent }}</UiTableCell><UiTableCell>{{ r.late }} · {{ r.lateMinutes }} min</UiTableCell><UiTableCell>{{ r.permits }}</UiTableCell><UiTableCell>{{ r.medical }}</UiTableCell>
            </UiTableRow>
          </UiTableBody>
        </UiTable>
        <UiEmpty v-if="!rows.length"><UiEmptyTitle>Sin coincidencias</UiEmptyTitle></UiEmpty>
      </div>
      <p class="text-xs text-muted-foreground">Los importes corresponden a sueldos mensuales. El prorrateo y el cálculo del pago neto quedan pendientes.</p>
      <OrganizationListPagination v-model="page" :total="rows.length" :page-size="15" />
      <UiDialog v-model:open="history">
        <UiDialogScrollContent>
          <UiDialogHeader><UiDialogTitle>Historial de pago</UiDialogTitle><UiDialogDescription>{{ displayDate(period.start) }} – {{ displayDate(period.end) }}</UiDialogDescription></UiDialogHeader>
          <p v-if="!pay.events.length">Periodo aún sin abrir.</p>
          <article v-for="e in pay.events" :key="e.date" class="border-l-2 pl-3 text-sm">
            <strong>{{ e.status }}</strong> · {{ e.author }}<p>{{ limaTime(e.date) }}</p><p class="wrap-anywhere">{{ e.reason }}</p>
          </article>
        </UiDialogScrollContent>
      </UiDialog>
      <UiDialog :open="open" @update:open="v => { if (!busy) open = v }">
        <UiDialogScrollContent>
          <UiDialogHeader>
            <UiDialogTitle>{{ nextPayAction[pay.status] }}</UiDialogTitle>
            <UiDialogDescription>{{ displayDate(period.start) }} – {{ displayDate(period.end) }} · {{ pay.rows.length }} trabajadores</UiDialogDescription>
          </UiDialogHeader>
          <p class="text-sm">{{ labels[pay.status] }}</p>
          <UiField v-if="pay.status === 'CERRADO'"><UiFieldLabel for="pay-reason">Motivo de reapertura</UiFieldLabel><UiTextarea id="pay-reason" v-model="reason" maxlength="500" /></UiField>
          <UiFieldError v-if="message">{{ message }}</UiFieldError>
          <UiDialogFooter>
            <UiButton variant="outline" :disabled="busy" @click="open = false">Cancelar</UiButton>
            <UiButton :disabled="busy || (pay.status === 'CERRADO' && !reason.trim())" @click="submit">{{ nextPayAction[pay.status] }}</UiButton>
          </UiDialogFooter>
        </UiDialogScrollContent>
      </UiDialog>
    </template>
  </div>
</template>
