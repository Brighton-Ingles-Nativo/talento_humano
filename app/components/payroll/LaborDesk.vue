<script setup lang="ts">
import { DownloadIcon, RefreshCwIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { limaTime } from '#shared/utils/interviews'

const props = defineProps<{
  companyId: string
  section: 'boletas' | 'expediente' | 'personal'
  contractId?: string
  initialTab?: 'contratos' | 'vacaciones'
}>()
const emit = defineEmits<{ saved: [] }>()
const embedded = props.section === 'expediente'
const manage = props.section !== 'personal'
const tab = ref(props.initialTab ?? (manage ? props.section === 'boletas' ? 'boletas' : 'contratos' : 'asistencia'))
const { token } = useAuth()
const headers = { authorization: 'Bearer ' + token.value }
const url = `/api/rrhh/personal/labor/${props.companyId}` as const
const route = useRoute()
const contract = ref(props.contractId ?? (props.section === 'boletas' && typeof route.query.contrato === 'string' ? route.query.contrato : ''))
const focusedPeriod = props.section === 'boletas' && typeof route.query.periodo === 'string' ? route.query.periodo : ''
const month = ref(limaTime(new Date()).slice(0, 7))
const { data, refresh, status, error } = useFetch(url, { headers, server: false, query: { view: embedded ? 'expediente' : manage ? 'gestion' : 'personal', contract, month, period: focusedPeriod } })
const d = computed(() => data.value?.detail)
const selected = computed(() => data.value?.contractId)
const docs = computed(() => d.value?.documents.filter(f => (!focusedPeriod || f.periodId === focusedPeriod) && f.kind === (tab.value === 'boletas' ? 'BOLETA' : 'CONTRATO')) ?? [])
const modal = ref('')
const title = ref('')
const period = ref('')
const id = ref('')
const file = ref<File>()
const confirm = ref(false)
const start = ref('')
const end = ref('')
const reason = ref('')
const credit = ref(0)
const busy = ref(false)
const message = ref('')
const day = (value: string) => value.slice(0, 10).split('-').reverse().join('/')
function edit(action: string, doc = '') {
  modal.value = action
  message.value = ''
  id.value = doc
  file.value = undefined
  confirm.value = false
  start.value = ''
  end.value = ''
  reason.value = ''
  title.value = ''
  period.value = data.value?.periods.find(p => p.id === focusedPeriod)?.id ?? ''
  credit.value = d.value?.vacationCredit ?? 0
}
async function save() {
  if (busy.value || !selected.value) return
  busy.value = true
  const form = new FormData()
  const fields = { action: modal.value, contract: selected.value, id: id.value, period: period.value, title: title.value, start: start.value,
    end: end.value, reason: reason.value, credit: String(credit.value), confirm: confirm.value ? 'si' : '' }
  for (const [key, value] of Object.entries(fields)) form.set(key, value)
  if (file.value) form.set('file', file.value)
  try {
    await $fetch(url, { method: 'POST', headers, body: form })
    emit('saved')
    modal.value = ''
    await refresh()
    toast.success('Guardado')
  }
  catch (e) { message.value = (e as { data?: { message?: string } }).data?.message ?? 'No se pudo guardar.' }
  finally { busy.value = false }
}
async function download(doc: { id: string, title: string }, signed = false) {
  try {
    const blob = await $fetch<Blob>(`${url}/documents/${doc.id}`, { headers, query: { signed: signed ? 1 : 0 }, responseType: 'blob' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = doc.title + (signed ? ' - firmado' : '') + '.pdf'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
    await refresh()
  }
  catch { toast.error('No se pudo descargar el PDF.') }
}
const actions: Record<string, string> = { payslip: 'Publicar boleta', contract: 'Agregar documento contractual', sign: 'Entregar copia firmada', credit: 'Actualizar crédito vacacional', request: 'Solicitar vacaciones', schedule: 'Programar vacaciones', approve: 'Aprobar vacaciones', reject: 'Rechazar solicitud' }
</script>
<template>
  <div class="space-y-4">
    <header v-if="!embedded" class="flex flex-wrap items-center gap-2"><h1 class="mr-auto text-2xl font-semibold">{{ section === 'personal' ? 'Mi información laboral' : 'Boletas de pago' }}</h1><UiButton size="icon" variant="outline" aria-label="Actualizar" @click="refresh()"><RefreshCwIcon /></UiButton></header>
    <div v-if="focusedPeriod" class="flex flex-wrap items-center gap-2">
      <UiButton as-child variant="outline"><NuxtLink :to="{ path: '/planillas/periodos-de-pago', query: { periodo: focusedPeriod } }">Volver al periodo</NuxtLink></UiButton>
      <UiButton as-child variant="ghost"><NuxtLink to="/planillas/boletas">Ver todas las boletas</NuxtLink></UiButton>
    </div>
    <p v-if="error" role="alert">{{ error.statusCode === 403 ? 'Se requiere acceso de RRHH para gestionar este expediente. El trabajador puede consultar Mi información laboral.' : 'No se pudo cargar la información.' }}</p>
    <UiSkeleton v-else-if="!data" class="h-36" />
    <UiEmpty v-else-if="!selected" class="border"><UiEmptyTitle>Sin contratos disponibles</UiEmptyTitle></UiEmpty>
    <template v-else-if="d">
      <UiSelect v-if="!embedded" :model-value="selected" @update:model-value="v => contract = String(v)">
        <UiSelectTrigger class="w-full sm:max-w-xl" aria-label="Contrato"><UiSelectValue /></UiSelectTrigger>
        <UiSelectContent><UiSelectItem v-for="w in data.workers" :key="w.id" :value="w.id">{{ w.employee.fullName }} · {{ w.employee.dni }} · {{ w.position }} · {{ day(w.startDate) }}</UiSelectItem></UiSelectContent>
      </UiSelect>
      <UiTabs v-model="tab" class="gap-4">
        <UiTabsList v-if="section !== 'boletas'" class="h-auto flex-wrap">
          <UiTabsTrigger v-if="!manage" value="asistencia">Asistencia</UiTabsTrigger>
          <UiTabsTrigger v-if="!manage" value="boletas">Boletas</UiTabsTrigger>
          <UiTabsTrigger value="contratos">Documentos</UiTabsTrigger><UiTabsTrigger value="vacaciones">Vacaciones</UiTabsTrigger>
        </UiTabsList>
        <UiTabsContent value="asistencia" class="space-y-3">
          <UiInput v-model="month" class="w-fit" type="month" aria-label="Mes de asistencia" />
          <UiTable><UiTableHeader><UiTableRow><UiTableHead v-for="s in ['Fecha', 'Turno', 'Estado', 'Entrada', 'Inicio de refrigerio', 'Fin de refrigerio', 'Salida']" :key="s">{{ s }}</UiTableHead></UiTableRow></UiTableHeader>
            <UiTableBody><UiTableRow v-for="p in d.punches" :key="p.date"><UiTableCell>{{ day(p.date) }}</UiTableCell><UiTableCell>{{ p.shift }}</UiTableCell><UiTableCell>{{ p.status }}</UiTableCell><UiTableCell v-for="k in (['arrival', 'breakStart', 'breakEnd', 'departure'] as const)" :key="k">{{ p[k] || 'Sin marcar' }}</UiTableCell></UiTableRow></UiTableBody></UiTable>
          <p v-if="!d.punches.length">Sin jornadas en este mes.</p>
        </UiTabsContent>
        <UiTabsContent v-for="kind in ['contratos','boletas']" :key="kind" :value="kind" class="space-y-3">
          <UiButton v-if="manage && (kind !== 'boletas' || data.periods.length)" :disabled="status === 'pending'" @click="edit(kind === 'boletas' ? 'payslip' : 'contract')">{{ kind === 'boletas' ? 'Publicar boleta' : 'Agregar documento contractual' }}</UiButton>
          <UiEmpty v-if="!docs.length" class="border">
            <UiEmptyTitle>Sin documentos publicados</UiEmptyTitle>
            <UiEmptyDescription v-if="manage && kind === 'boletas' && !data.periods.length">Para publicar una boleta, confirma los importes y cierra el periodo de pago.</UiEmptyDescription>
          </UiEmpty>
          <UiCard v-for="doc in docs" :key="doc.id" class="flex flex-row flex-wrap items-center gap-2 p-4">
            <div class="mr-auto"><strong>{{ doc.title }}</strong><p class="text-xs">{{ day(doc.createdAt) }} · {{ kind === 'boletas' ? doc.receivedAt ? 'Recibida el ' + limaTime(doc.receivedAt) : 'Pendiente de recepción' : doc.signedAt ? 'Copia firmada entregada el ' + limaTime(doc.signedAt) : 'Pendiente de firma' }}</p></div>
            <UiButton variant="outline" size="sm" @click="download(doc)"><DownloadIcon /> PDF</UiButton>
            <UiButton v-if="doc.signedAt" variant="outline" size="sm" @click="download(doc, true)">Copia firmada</UiButton>
            <UiButton v-else-if="!manage && kind === 'contratos'" size="sm" @click="edit('sign', doc.id)">Entregar copia firmada</UiButton>
          </UiCard>
        </UiTabsContent>
        <UiTabsContent value="vacaciones" class="space-y-3">
          <UiCard class="gap-2 p-4"><strong>Saldo disponible · {{ d.vacationCredit - data.used }} días</strong><p>Crédito acumulado {{ d.vacationCredit }} · Días aprobados {{ data.used }}</p></UiCard>
          <div class="flex flex-wrap gap-2"><UiButton v-if="manage" variant="outline" @click="edit('credit')">Actualizar crédito</UiButton><UiButton @click="edit(manage ? 'schedule' : 'request')">{{ manage ? 'Programar vacaciones' : 'Solicitar vacaciones' }}</UiButton></div>
          <p v-if="!d.requests.length">Sin solicitudes.</p>
          <div v-for="r in d.requests" :key="r.id" class="flex flex-wrap items-center gap-2 border-b pb-3">
            <div class="mr-auto"><strong>{{ day(r.start) }} al {{ day(r.end) }}</strong><p class="text-sm">{{ r.reason }} · {{ r.reviewer?.name }}</p></div><UiBadge>{{ r.status }}</UiBadge>
            <template v-if="manage && r.status === 'PENDIENTE'"><UiButton size="sm" @click="edit('approve', r.id)">Aprobar</UiButton><UiButton size="sm" variant="outline" @click="edit('reject', r.id)">Rechazar</UiButton></template>
          </div>
        </UiTabsContent>
      </UiTabs>
    </template>
    <UiDialog :open="!!modal" @update:open="v => { if (!v && !busy) modal = '' }">
      <UiDialogScrollContent class="min-w-0 grid-cols-1 p-4">
        <UiDialogHeader><UiDialogTitle>{{ actions[modal] }}</UiDialogTitle><UiDialogDescription>{{ data?.workers.find(w => w.id === selected)?.employee.fullName }}</UiDialogDescription></UiDialogHeader>
        <form class="space-y-3" @submit.prevent="save">
          <UiField v-if="modal === 'credit'"><UiFieldLabel for="credit">Días acumulados reconocidos</UiFieldLabel><UiInput id="credit" v-model="credit" type="number" required :min="data?.used" max="10000" /></UiField>
          <template v-if="['request','schedule'].includes(modal)">
            <UiField><UiFieldLabel for="start">Inicio</UiFieldLabel><UiInput id="start" v-model="start" type="date" required /></UiField>
            <UiField><UiFieldLabel for="end">Fin</UiFieldLabel><UiInput id="end" v-model="end" type="date" required :min="start" /></UiField>
            <UiField><UiFieldLabel for="reason">Observación</UiFieldLabel><UiTextarea id="reason" v-model="reason" maxlength="500" /></UiField>
          </template>
          <UiField v-if="modal === 'payslip'"><UiFieldLabel>Periodo de pago</UiFieldLabel>
            <UiSelect v-model="period"><UiSelectTrigger class="w-full"><UiSelectValue placeholder="Selecciona el periodo" /></UiSelectTrigger>
              <UiSelectContent><UiSelectItem v-for="p in data?.periods" :key="p.id" :value="p.id">{{ day(p.start) }} al {{ day(p.end) }}</UiSelectItem></UiSelectContent>
            </UiSelect><UiFieldDescription v-if="!data?.periods.length">No hay periodos de pago cerrados con importes confirmados pendientes de publicación para este contrato.</UiFieldDescription>
          </UiField>
          <UiField v-if="modal === 'contract' || modal === 'payslip'"><UiFieldLabel for="title">Título</UiFieldLabel><UiInput id="title" v-model="title" required maxlength="180" /></UiField>
          <UiField v-if="['contract','sign','payslip'].includes(modal)"><UiFieldLabel for="pdf">Documento PDF · hasta 10 MB</UiFieldLabel><UiInput id="pdf" type="file" accept=".pdf" required @change="file = ($event.target as HTMLInputElement).files?.[0]" /></UiField>
          <label v-if="modal === 'sign'" class="flex items-center gap-2"><UiCheckbox v-model="confirm" /> Confirmo que adjunto mi copia firmada.</label>
          <UiFieldError v-if="message">{{ message }}</UiFieldError>
          <UiDialogFooter><UiButton type="button" variant="outline" :disabled="busy" @click="modal = ''">Cancelar</UiButton><UiButton type="submit" :disabled="busy || (modal === 'sign' && !confirm) || (modal === 'payslip' && !period)">{{ actions[modal] }}</UiButton></UiDialogFooter>
        </form>
      </UiDialogScrollContent>
    </UiDialog>
  </div>
</template>
