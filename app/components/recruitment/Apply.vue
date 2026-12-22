<script setup lang="ts">
import { FileTextIcon, PlusIcon } from '@lucide/vue'
import { parseApplicant, resumeLimit } from '#shared/utils/applications'

const props = defineProps<{
  openingId?: string
  title?: string
  company?: string
  companyId?: string
  openings?: { id: string, title: string, branch: string }[]
}>()
const emit = defineEmits<{ saved: [id: string] }>()
const { token } = useAuth()
const open = ref(false)
const busy = ref(false)
const message = ref('')
const done = ref(false)
const consent = ref(false)
const talentConsent = ref(false)
const job = ref('')
const form = ref({ fullName: '', phone: '', email: '' })
const uid = useId()
watch(open, (value) => {
  if (!value) return
  job.value = props.openingId || ''
  done.value = false
  consent.value = false
  talentConsent.value = false
  message.value = ''
  form.value = { fullName: '', phone: '', email: '' }
})

async function submit(event: Event) {
  if (!job.value || busy.value) return
  const body = new FormData(event.currentTarget as HTMLFormElement)
  const file = body.get('resume')
  const applicant = parseApplicant(form.value)
  if (!applicant) {
    message.value = 'Revisa el nombre, el correo y el teléfono de 7 a 15 dígitos.'
    return
  }
  if (!(file instanceof File) || file.type !== 'application/pdf' || file.size > resumeLimit) {
    message.value = 'Adjunta un PDF de hasta 5 MB.'
    return
  }
  for (const [key, value] of Object.entries(applicant)) body.set(key, value)
  if (consent.value) body.set('consent', 'yes')
  if (talentConsent.value) body.set('talentConsent', 'yes')
  busy.value = true
  message.value = ''
  try {
    if (props.companyId) {
      await $fetch(`/api/rrhh/seleccion/applications/${props.companyId}/${job.value}/register`, {
        method: 'POST', headers: { authorization: `Bearer ${token.value}` }, body,
      })
      emit('saved', job.value)
      open.value = false
    }
    else {
      await $fetch(`/api/rrhh/seleccion/jobs/${job.value}/apply`, { method: 'POST', body })
      done.value = true
    }
  }
  catch (error) {
    const code = (error as { statusCode?: number }).statusCode
    message.value = code === 409 ? 'Revisa si ya se registró ese correo en esta convocatoria.'
      : code === 404 ? 'Esta convocatoria ya no recibe postulaciones.'
        : code === 400 || code === 413 ? 'Revisa los datos y adjunta un PDF válido de hasta 5 MB.'
          : 'No se pudo guardar la postulación. Vuelve a intentarlo.'
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <UiDialog :open="open" @update:open="value => { if (!busy) open = value }">
    <UiDialogTrigger as-child>
      <UiButton :disabled="!!companyId && !openings?.length">
        <PlusIcon v-if="companyId" />{{ companyId ? 'Registrar postulación' : 'Postular' }}
      </UiButton>
    </UiDialogTrigger>
    <UiDialogScrollContent>
      <UiDialogHeader>
        <UiDialogTitle>{{ done ? 'Postulación recibida' : companyId ? 'Registrar postulación' : 'Postular a ' + title }}</UiDialogTitle>
        <UiDialogDescription>{{ done ? 'Enviamos tus datos y tu CV al equipo de selección de ' + company + '.' : company || 'Ingresa los datos del postulante.' }}</UiDialogDescription>
      </UiDialogHeader>
      <UiDialogClose v-if="done" as-child><UiButton>Listo</UiButton></UiDialogClose>
      <form v-else class="space-y-4" @submit.prevent="submit">
        <UiField v-if="companyId">
          <UiFieldLabel :for="uid + '-job'">Convocatoria</UiFieldLabel>
          <UiSelect v-model="job" required>
            <UiSelectTrigger :id="uid + '-job'" class="w-full"><UiSelectValue placeholder="Seleccionar convocatoria" /></UiSelectTrigger>
            <UiSelectContent>
              <UiSelectItem v-for="item in openings" :key="item.id" :value="item.id">{{ item.title }} · {{ item.branch }} · {{ item.id.slice(0, 6) }}</UiSelectItem>
            </UiSelectContent>
          </UiSelect>
        </UiField>
        <UiField>
          <UiFieldLabel :for="uid + '-name'">Nombres y apellidos</UiFieldLabel>
          <UiInput :id="uid + '-name'" v-model="form.fullName" required maxlength="180" />
        </UiField>
        <UiField>
          <UiFieldLabel :for="uid + '-email'">Correo electrónico</UiFieldLabel>
          <UiInput :id="uid + '-email'" v-model="form.email" type="email" required maxlength="254" />
        </UiField>
        <UiField>
          <UiFieldLabel :for="uid + '-phone'">Teléfono</UiFieldLabel>
          <UiInput :id="uid + '-phone'" v-model="form.phone" type="tel" required maxlength="25" />
        </UiField>
        <UiField>
          <UiFieldLabel :for="uid + '-cv'"><FileTextIcon class="size-4" /> CV en PDF · Hasta 5 MB</UiFieldLabel>
          <input :id="uid + '-cv'" class="w-full rounded-lg border p-2 text-sm file:mr-3 file:cursor-pointer file:rounded-md file:bg-muted file:px-3 file:py-1" name="resume" type="file" required accept="application/pdf,.pdf">
        </UiField>
        <div v-if="!companyId" class="flex items-start gap-2">
          <UiCheckbox :id="uid + '-consent'" v-model="consent" required />
          <UiLabel :for="uid + '-consent'" class="leading-5">Autorizo a {{ company }} a utilizar mis datos y mi CV para esta convocatoria.</UiLabel>
        </div>
        <div class="flex items-start gap-2">
          <UiCheckbox :id="uid + '-talent'" v-model="talentConsent" />
          <UiLabel :for="uid + '-talent'" class="leading-5">
            {{ companyId ? 'El postulante autorizó conservar y reutilizar estos datos y su CV para futuras convocatorias de la empresa.' : 'Autorizo a ' + company + ' a conservar y reutilizar mis datos y CV para futuras convocatorias (opcional).' }}
          </UiLabel>
        </div>
        <UiFieldError v-if="message">{{ message }}</UiFieldError>
        <UiDialogFooter>
          <UiDialogClose as-child><UiButton type="button" variant="outline" :disabled="busy">Cancelar</UiButton></UiDialogClose>
          <UiButton type="submit" :disabled="busy || !job || (!companyId && !consent)">{{ busy ? 'Guardando…' : companyId ? 'Registrar' : 'Enviar postulación' }}</UiButton>
        </UiDialogFooter>
      </form>
    </UiDialogScrollContent>
  </UiDialog>
</template>
