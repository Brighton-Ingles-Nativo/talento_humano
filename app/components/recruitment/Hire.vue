<script setup lang="ts">
import { CopyIcon, LoaderCircleIcon, UserRoundCheckIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { contractTypes, parseHire } from '#shared/utils/hiring'

const props = defineProps<{
  companyId: string
  applicant: { id: string, fullName: string, phone: string, candidate: { email: string } }
  job: { title: string, area: string, branchId: string, branch: string, available: number }
  disabled: boolean
}>()
const emit = defineEmits<{ hired: [] }>()
const { token } = useAuth()
const headers = { authorization: `Bearer ${token.value}` }
const url = `/api/rrhh/seleccion/applications/${props.companyId}/${props.applicant.id}/hire` as const
const open = ref(false)
const busy = ref(false)
const ready = ref(false)
const error = ref('')
const confirmed = ref(false)
const account = ref<{ name: string, id: string, active: boolean } | null>(null)
const result = ref<{ link: string, completed: boolean } | null>(null)
const form = reactive({ dni: '', fullName: props.applicant.fullName, dniUbigeo: '', birthDate: '', address: '', startDate: '', endDate: '', monthlySalary: '', contractType: 'Indefinido' })
const looking = ref(false)
const lookupMessage = ref('')
const suggestion = ref<{ fullName: string, birthDate: string, dniUbigeo: string, location: string }>()
let request: AbortController | undefined
function cancelLookup() {
  request?.abort()
  looking.value = false
}
onBeforeUnmount(cancelLookup)
watch(() => form.dni, () => {
  cancelLookup()
  const old = suggestion.value
  if (old) {
    if (form.fullName === old.fullName) form.fullName = props.applicant.fullName
    if (form.birthDate === old.birthDate) form.birthDate = ''
  }
  form.dniUbigeo = ''
  suggestion.value = undefined
  lookupMessage.value = ''
})
watch([() => form.dni, open], ([dni, visible]) => {
  if (visible && !suggestion.value && /^\d{8}$/.test(dni)) void lookup()
})
watch(form, () => { confirmed.value = false })
async function lookup() {
  if (looking.value || !/^\d{8}$/.test(form.dni)) return
  const controller = new AbortController()
  request = controller
  looking.value = true
  lookupMessage.value = ''
  confirmed.value = false
  try {
    const person = await $fetch(`/api/rrhh/seleccion/applications/${props.companyId}/${props.applicant.id}/lookup-dni`, {
      method: 'POST', headers, body: { dni: form.dni }, signal: controller.signal, timeout: 20000,
    })
    if (controller.signal.aborted) return
    suggestion.value = person
    if (person.fullName && (!form.fullName || form.fullName === props.applicant.fullName)) form.fullName = person.fullName
    if (!form.birthDate) form.birthDate = person.birthDate
    form.dniUbigeo = person.dniUbigeo
  }
  catch {
    if (!controller.signal.aborted) lookupMessage.value = 'No se encontraron datos. Completa la información manualmente.'
  }
  finally {
    if (request === controller) looking.value = false
  }
}
watch(() => form.contractType, () => { form.endDate = '' })

async function toggle(value: boolean) {
  if (busy.value) return
  open.value = value
  if (!value) {
    cancelLookup()
    if (result.value) emit('hired')
    return
  }
  if (result.value) return
  ready.value = false
  confirmed.value = false
  error.value = ''
  try {
    account.value = (await $fetch(url, { headers })).account
    ready.value = true
  }
  catch {
    error.value = 'No se pudo verificar la cuenta. Actualiza la ficha.'
  }
}

async function hire() {
  if (busy.value || looking.value || !ready.value || !confirmed.value || result.value) return
  const fields = parseHire(form)
  if (!fields) {
    error.value = 'Revisa el DNI, las fechas y la remuneración. El fin del contrato debe ser igual o posterior al ingreso.'
    return
  }
  busy.value = true
  error.value = ''
  try {
    const response = await $fetch(url, {
      method: 'POST', headers,
      body: { ...fields, confirmed: true, accountId: account.value?.id ?? null, position: props.job.title, area: props.job.area, branchId: props.job.branchId },
    })
    result.value = {
      link: response.activation ? window.location.origin + '/activar#' + response.activation : '',
      completed: response.completed,
    }
  }
  catch (err) {
    error.value = (err as { data?: { message?: string } }).data?.message || 'No se pudo registrar la contratación.'
  }
  finally { busy.value = false }
}
async function copyLink() {
  try {
    await navigator.clipboard.writeText(result.value!.link)
    toast.success('Enlace copiado')
  }
  catch { toast.error('Selecciona el enlace y cópialo manualmente.') }
}
</script>

<template>
  <UiDialog :open="open" @update:open="toggle">
    <UiDialogTrigger as-child>
      <UiButton class="w-full" :disabled="disabled || !job.available"><UserRoundCheckIcon />{{ job.available ? 'Contratar' : 'Vacantes cubiertas' }}</UiButton>
    </UiDialogTrigger>
    <UiDialogScrollContent class="sm:max-w-xl" @interact-outside.prevent @escape-key-down="event => { if (result?.link) event.preventDefault() }">
      <UiDialogHeader>
        <UiDialogTitle>{{ result ? 'Contratación registrada' : 'Contratar a ' + applicant.fullName }}</UiDialogTitle>
        <UiDialogDescription>{{ job.title }} · {{ job.area }} · {{ job.branch }}</UiDialogDescription>
      </UiDialogHeader>
      <template v-if="result">
        <p>Se registraron el legajo y el contrato de {{ applicant.fullName }}. <span v-if="result.completed">La convocatoria se cerró al cubrir la última vacante.</span></p>
        <template v-if="result.link">
          <UiField>
            <UiFieldLabel for="activation">Enlace de activación para {{ applicant.candidate.email }}</UiFieldLabel>
            <UiInput id="activation" :model-value="result.link" readonly />
            <UiFieldDescription>Cópialo antes de cerrar y entrégalo al trabajador. Solo se muestra aquí, vence en 48 horas y sirve una vez.</UiFieldDescription>
          </UiField>
          <UiButton variant="outline" @click="copyLink"><CopyIcon /> Copiar enlace</UiButton>
        </template>
        <p v-else>Se vinculó la cuenta existente de {{ applicant.candidate.email }}.</p>
        <UiDialogClose as-child><UiButton>Listo</UiButton></UiDialogClose>
      </template>
      <UiFieldError v-else-if="error && !ready">{{ error }}</UiFieldError>
      <UiSkeleton v-else-if="!ready" class="h-40" />
      <form v-else class="grid gap-4 sm:grid-cols-2" @submit.prevent="hire">
        <div class="space-y-1 rounded-lg bg-muted p-3 text-sm wrap-anywhere sm:col-span-2">
          <p class="font-medium">{{ applicant.candidate.email }} · {{ applicant.phone }}</p>
          <p v-if="account">Cuenta existente de {{ account.name }}. Se conservarán sus credenciales.</p>
          <p v-else>Se creará una cuenta con este correo al confirmar.</p>
          <UiFieldError v-if="account && !account.active">La cuenta está inactiva.</UiFieldError>
        </div>
        <UiField>
          <UiFieldLabel for="dni">DNI <LoaderCircleIcon v-if="looking" class="size-4 animate-spin" aria-label="Consultando DNI" /></UiFieldLabel>
          <UiInput id="dni" v-model="form.dni" required inputmode="numeric" maxlength="8" pattern="[0-9]{8}" placeholder="8 dígitos" />
          <UiFieldDescription v-if="lookupMessage" role="status">{{ lookupMessage }}</UiFieldDescription>
        </UiField>
        <UiField>
          <UiFieldLabel for="birth">Fecha de nacimiento</UiFieldLabel>
          <UiInput id="birth" v-model="form.birthDate" type="date" required />
        </UiField>
        <UiField class="sm:col-span-2">
          <UiFieldLabel for="legal-name">Nombres y apellidos del trabajador</UiFieldLabel>
          <UiInput id="legal-name" v-model="form.fullName" maxlength="180" required />
          <!-- <UiFieldDescription v-if="form.fullName !== applicant.fullName">Nombre en la postulación: {{ applicant.fullName }}</UiFieldDescription> -->
        </UiField>
        <UiField class="sm:col-span-2">
          <UiFieldLabel for="address">Domicilio</UiFieldLabel>
          <UiInput id="address" v-model="form.address" required maxlength="250" />
        </UiField>
        <UiSeparator class="sm:col-span-2" />
        <UiField>
          <UiFieldLabel for="contract">Tipo de contrato</UiFieldLabel>
          <UiSelect v-model="form.contractType">
            <UiSelectTrigger id="contract" class="w-full"><UiSelectValue /></UiSelectTrigger>
            <UiSelectContent><UiSelectItem v-for="type in contractTypes" :key="type" :value="type">{{ type }}</UiSelectItem></UiSelectContent>
          </UiSelect>
        </UiField>
        <UiField>
          <UiFieldLabel for="salary">Remuneración mensual (S/)</UiFieldLabel>
          <UiInput id="salary" v-model="form.monthlySalary" type="number" min="0.01" max="9999999999.99" step="0.01" required />
        </UiField>
        <UiField>
          <UiFieldLabel for="start">Fecha de ingreso</UiFieldLabel>
          <UiInput id="start" v-model="form.startDate" type="date" required />
        </UiField>
        <UiField v-if="form.contractType === 'Plazo fijo'">
          <UiFieldLabel for="end">Fin del contrato</UiFieldLabel>
          <UiInput id="end" v-model="form.endDate" :min="form.startDate" type="date" required />
        </UiField>
        <div class="flex items-start gap-2 sm:col-span-2">
          <UiCheckbox id="confirm-hire" v-model="confirmed" required />
          <UiLabel for="confirm-hire" class="leading-5">Verifiqué la identidad, el correo y las condiciones de contratación. {{ job.available === 1 ? 'Se cubrirá la última plaza y se cerrará la convocatoria.' : '' }}</UiLabel>
        </div>
        <UiFieldError v-if="error" class="sm:col-span-2">{{ error }}</UiFieldError>
        <UiDialogFooter class="sm:col-span-2">
          <UiDialogClose as-child><UiButton type="button" variant="outline" :disabled="busy">Cancelar</UiButton></UiDialogClose>
          <UiButton type="submit" :disabled="!confirmed || busy || looking || account?.active === false">{{ busy ? 'Registrando…' : 'Confirmar contratación' }}</UiButton>
        </UiDialogFooter>
      </form>
    </UiDialogScrollContent>
  </UiDialog>
</template>
