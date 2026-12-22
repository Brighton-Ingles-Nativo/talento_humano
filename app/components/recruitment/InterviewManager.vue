<script setup lang="ts">
import { CalendarPlusIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { canScheduleInterview, interviewLabel, interviewModes, interviewResults, interviewStates, limaTime, type Interview, type InterviewMode, type InterviewResult } from '#shared/utils/interviews'

const props = defineProps<{
  companyId: string
  applicationId: string
  stage: string
  name: string
  phone: string
  interviews: Interview[]
  interviewers: { id: string, name: string, username: string }[]
  disabled: boolean
}>()
const emit = defineEmits<{ saved: [id: string] }>()
const { token, user } = useAuth()
const titles = { schedule: 'Programar entrevista', reschedule: 'Reprogramar entrevista', cancel: 'Cancelar entrevista', result: 'Registrar resultado' }
const action = ref<keyof typeof titles>('schedule')
const scheduling = computed(() => ['schedule', 'reschedule'].includes(action.value))
const eligible = computed(() => canScheduleInterview(props.stage))
const open = ref(false)
const busy = ref(false)
const error = ref('')
const selected = ref<Interview>()
const date = ref('')
const time = ref('')
const interviewerId = ref('')
const mode = ref<InterviewMode>('PRESENCIAL')
const location = ref('')
const notes = ref('')
const result = ref<InterviewResult>()
const feedback = ref('')
const labels = { PRESENCIAL: 'Dirección', VIRTUAL: 'Enlace de reunión (https)', TELEFONICA: 'Teléfono' }
watch(mode, (value) => {
  location.value = value === 'TELEFONICA' ? props.phone : ''
}, { flush: 'sync' })

function edit(type: keyof typeof titles, item?: Interview) {
  action.value = type
  selected.value = item
  const local = item ? limaTime(item.scheduledAt) : ''
  date.value = local.slice(0, 10)
  time.value = local.slice(11)
  const responsible = item?.interviewer.id ?? user.value?.id
  interviewerId.value = props.interviewers.find(u => u.id === responsible)?.id ?? ''
  mode.value = item?.mode ?? 'PRESENCIAL'
  location.value = item?.location ?? ''
  notes.value = item?.notes ?? ''
  result.value = undefined
  feedback.value = ''
  error.value = ''
  open.value = true
}

async function save() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const details = scheduling.value
      ? { date: date.value, time: time.value, interviewerId: interviewerId.value, mode: mode.value, location: location.value, notes: notes.value }
      : { result: result.value, feedback: feedback.value }
    await $fetch(`/api/rrhh/seleccion/applications/${props.companyId}/${props.applicationId}/interviews`, {
      method: 'POST', headers: { authorization: 'Bearer ' + token.value },
      body: { action: action.value, id: selected.value?.id, version: selected.value?.version, ...details },
    })
    open.value = false
    toast.success('Entrevista guardada')
    emit('saved', props.applicationId)
  }
  catch (err) {
    error.value = (err as { data?: { message?: string } }).data?.message ?? 'No se pudo guardar la entrevista.'
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <section v-if="eligible || interviews.length" class="space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h3 class="font-medium">Entrevistas</h3>
      <UiButton v-if="eligible" size="sm" :disabled="disabled" @click="edit('schedule')"><CalendarPlusIcon /> Programar entrevista</UiButton>
    </div>
    <article v-for="item in interviews" :key="item.id" class="space-y-2 rounded-xl border p-3 text-sm wrap-anywhere">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <strong>{{ interviewLabel(item.scheduledAt) }}</strong>
        <UiBadge variant="secondary">{{ item.result ? interviewResults[item.result] : interviewStates[item.status] }}</UiBadge>
      </div>
      <p>{{ item.interviewer.name }} · {{ interviewModes[item.mode] }}</p>
      <a v-if="item.mode === 'VIRTUAL'" class="underline" :href="item.location" target="_blank" rel="noopener noreferrer">Abrir reunión</a>
      <p v-else>{{ item.location }}</p>
      <p v-if="item.notes" class="whitespace-pre-wrap text-muted-foreground">{{ item.notes }}</p>
      <p v-if="item.feedback" class="border-t pt-2 whitespace-pre-wrap">{{ item.feedback }}</p>
      <div v-if="item.status === 'PROGRAMADA'" class="flex flex-wrap gap-1">
        <UiButton size="sm" :disabled="disabled" @click="edit('result', item)">Registrar resultado</UiButton>
        <UiButton v-if="eligible" size="sm" variant="outline" :disabled="disabled" @click="edit('reschedule', item)">Reprogramar</UiButton>
        <UiButton size="sm" variant="ghost" :disabled="disabled" @click="edit('cancel', item)">Cancelar</UiButton>
      </div>
    </article>
    <UiDialog :open="open" @update:open="value => { if (!busy) open = value }">
      <UiDialogScrollContent>
        <UiDialogHeader>
          <UiDialogTitle>{{ titles[action] }}</UiDialogTitle>
          <UiDialogDescription>{{ name }} · {{ selected ? interviewLabel(selected.scheduledAt) : 'Hora de Lima' }}</UiDialogDescription>
        </UiDialogHeader>
        <form class="space-y-4" @submit.prevent="save">
          <template v-if="scheduling">
            <div class="grid grid-cols-2 gap-3">
              <UiField><UiFieldLabel for="iv-date">Fecha</UiFieldLabel><UiInput id="iv-date" v-model="date" type="date" required /></UiField>
              <UiField><UiFieldLabel for="iv-time">Hora (Lima)</UiFieldLabel><UiInput id="iv-time" v-model="time" type="time" required /></UiField>
            </div>
            <UiField>
              <UiFieldLabel for="iv-user">Entrevistador</UiFieldLabel>
              <UiSelect v-model="interviewerId">
                <UiSelectTrigger id="iv-user" class="w-full"><UiSelectValue placeholder="Elegir responsable" /></UiSelectTrigger>
                <UiSelectContent><UiSelectItem v-for="u in interviewers" :key="u.id" :value="u.id">{{ u.name }} · {{ u.username }}</UiSelectItem></UiSelectContent>
              </UiSelect>
            </UiField>
            <UiField>
              <UiFieldLabel for="iv-mode">Modalidad</UiFieldLabel>
              <UiSelect v-model="mode">
                <UiSelectTrigger id="iv-mode" class="w-full"><UiSelectValue /></UiSelectTrigger>
                <UiSelectContent><UiSelectItem v-for="(label, key) in interviewModes" :key="key" :value="key">{{ label }}</UiSelectItem></UiSelectContent>
              </UiSelect>
            </UiField>
            <UiField><UiFieldLabel for="iv-place">{{ labels[mode] }}</UiFieldLabel><UiInput id="iv-place" v-model="location" :type="mode === 'VIRTUAL' ? 'url' : 'text'" maxlength="500" required /></UiField>
            <UiField><UiFieldLabel for="iv-notes">Observaciones</UiFieldLabel><UiTextarea id="iv-notes" v-model="notes" maxlength="1000" /></UiField>
          </template>
          <template v-else>
            <UiField v-if="action === 'result'">
              <UiFieldLabel for="iv-result">Resultado</UiFieldLabel>
              <UiSelect v-model="result">
                <UiSelectTrigger id="iv-result" class="w-full"><UiSelectValue placeholder="Elegir resultado" /></UiSelectTrigger>
                <UiSelectContent><UiSelectItem v-for="(label, key) in interviewResults" :key="key" :value="key">{{ label }}</UiSelectItem></UiSelectContent>
              </UiSelect>
            </UiField>
            <UiField><UiFieldLabel for="iv-feedback">{{ action === 'cancel' ? 'Motivo de cancelación' : 'Observaciones del entrevistador' }}</UiFieldLabel><UiTextarea id="iv-feedback" v-model="feedback" maxlength="1000" /></UiField>
          </template>
          <UiFieldError v-if="error">{{ error }}</UiFieldError>
          <UiDialogFooter>
            <UiButton type="button" variant="outline" :disabled="busy" @click="open = false">Volver</UiButton>
            <UiButton type="submit" :variant="action === 'cancel' ? 'destructive' : 'default'" :disabled="busy || (scheduling && !interviewerId) || (action === 'result' && !result)">{{ titles[action] }}</UiButton>
          </UiDialogFooter>
        </form>
      </UiDialogScrollContent>
    </UiDialog>
  </section>
</template>
