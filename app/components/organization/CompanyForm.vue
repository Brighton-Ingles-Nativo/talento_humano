<script setup lang="ts">
import type { Company, CompanyInput } from '#shared/types/company'
import { CheckIcon, CircleAlertIcon, LoaderCircleIcon, RotateCwIcon } from '@lucide/vue'
import { validateOrganization } from '#shared/utils/company-validation'
import { toast } from 'vue-sonner'

const props = defineProps<{ company?: Company }>()
const emit = defineEmits<{ saved: [company: Company], cancel: [] }>()
const form = reactive<CompanyInput>({
  ruc: props.company?.ruc ?? '', legalName: props.company?.legalName ?? '', tradeName: props.company?.tradeName ?? '',
  address: props.company?.address ?? '', department: props.company?.department ?? '', province: props.company?.province ?? '',
  district: props.company?.district ?? '', phone: props.company?.phone ?? '', email: props.company?.email ?? '', active: props.company?.active ?? true,
})
const { busy, errors, message, save } = useOrganizationRequest()
const { token } = useAuth()
const { state: rucState, message: rucMessage, loading: rucLoading, retry: retryRuc } = useCompanyRucLookup(form, (ruc, signal) => $fetch('/api/core/companies/lookup-ruc', {
  query: { ruc }, headers: { authorization: `Bearer ${token.value}` }, signal, retry: 0,
}))
const rucFeedback = computed(() => errors.value.ruc || rucState.value === 'error' ? 'error' : rucState.value === 'success' ? 'success' : undefined)
const rucStatus = computed(() => errors.value.ruc || (rucLoading.value ? 'Consultando RUC…' : rucMessage.value) || 'Ingresa un RUC de 11 dígitos.')
const canRetryRuc = computed(() => rucState.value === 'error' && /^\d{11}$/.test(form.ruc.trim()))

watch(() => form.ruc, () => { delete errors.value.ruc })

async function submit() {
  if (rucLoading.value) return
  errors.value = validateOrganization(form, 'company')
  message.value = ''
  if (Object.keys(errors.value).length) {
    document.getElementById(`company-${Object.keys(errors.value)[0]}`)?.focus()
    return
  }
  const company = await save<Company>(props.company ? `/api/core/companies/${props.company.id}` : '/api/core/companies', props.company ? 'PUT' : 'POST', { ...form })
  if (company) {
    toast.success(props.company ? 'Datos de la empresa actualizados.' : 'Empresa creada. Ya puedes registrar sus sedes.')
    emit('saved', company)
  }
}
</script>

<template>
  <form class="max-w-3xl space-y-8" novalidate @submit.prevent="submit">
    <fieldset :disabled="busy" class="space-y-6 disabled:opacity-70">
      <!--<legend class="mb-1 text-base font-semibold">Identificación</legend>
      <p class="text-sm text-muted-foreground">El RUC y la razón social son obligatorios. Los demás datos se pueden completar después.</p>-->
      <div class="grid gap-5 sm:grid-cols-2">
        <div class="space-y-2">
          <UiLabel for="company-ruc">RUC <span aria-hidden="true">*</span></UiLabel>
          <UiInputGroup :validation-state="rucFeedback" :aria-busy="rucLoading">
            <UiInputGroupInput id="company-ruc" v-model="form.ruc" inputmode="numeric" maxlength="11" required :aria-invalid="rucFeedback === 'error'" aria-describedby="company-ruc-status" :title="rucFeedback === 'error' ? rucStatus : undefined" />
            <UiInputGroupAddon v-if="rucLoading || rucFeedback" align="inline-end">
              <LoaderCircleIcon v-if="rucLoading" class="animate-spin motion-reduce:animate-none" aria-hidden="true" />
              <UiInputGroupButton v-else-if="canRetryRuc" type="button" size="icon-xs" :disabled="busy" aria-label="Reintentar búsqueda del RUC" :title="rucStatus" @click="retryRuc">
                <RotateCwIcon aria-hidden="true" />
              </UiInputGroupButton>
              <CheckIcon v-else-if="rucFeedback === 'success'" class="text-success" aria-hidden="true" />
              <CircleAlertIcon v-else class="text-destructive" aria-hidden="true" />
            </UiInputGroupAddon>
          </UiInputGroup>
          <span id="company-ruc-status" class="sr-only" role="status" aria-live="polite" aria-atomic="true">{{ rucStatus }}</span>
        </div>
        <div class="space-y-2">
          <UiLabel for="company-tradeName">Nombre comercial</UiLabel>
          <UiInput id="company-tradeName" :model-value="form.tradeName ?? ''" maxlength="200" :aria-invalid="!!errors.tradeName" @update:model-value="form.tradeName = String($event)" />
          <p v-if="errors.tradeName" class="text-sm text-destructive">{{ errors.tradeName }}</p>
        </div>
        <div class="space-y-2 sm:col-span-2">
          <UiLabel for="company-legalName">Razón social <span aria-hidden="true">*</span></UiLabel>
          <UiInput id="company-legalName" v-model="form.legalName" maxlength="200" required autocomplete="organization" :aria-invalid="!!errors.legalName" :aria-describedby="errors.legalName ? 'company-name-error' : undefined" />
          <p v-if="errors.legalName" id="company-name-error" class="text-sm text-destructive">{{ errors.legalName }}</p>
        </div>
      </div>
    </fieldset>
    <fieldset :disabled="busy" class="space-y-5 border-t pt-6 disabled:opacity-70">
      <legend class="float-left mb-5 w-full text-base font-semibold">Domicilio fiscal y contacto</legend>
      <div class="clear-both grid gap-5 sm:grid-cols-2">
        <OrganizationAddressFields :model-value="form" prefix="company" fiscal :errors="errors" @update:model-value="Object.assign(form, $event)" />
        <div class="space-y-2">
          <UiLabel for="company-phone">Teléfono</UiLabel>
          <UiInput id="company-phone" :model-value="form.phone ?? ''" type="tel" autocomplete="tel" maxlength="30" :aria-invalid="!!errors.phone" @update:model-value="form.phone = String($event)" />
          <p v-if="errors.phone" class="text-sm text-destructive">{{ errors.phone }}</p>
        </div>
        <div class="space-y-2">
          <UiLabel for="company-email">Correo de contacto</UiLabel>
          <UiInput id="company-email" :model-value="form.email ?? ''" type="email" autocomplete="email" maxlength="254" :aria-invalid="!!errors.email" @update:model-value="form.email = String($event)" />
          <p v-if="errors.email" class="text-sm text-destructive">{{ errors.email }}</p>
        </div>
      </div>
    </fieldset>
    <div class="flex items-start justify-between gap-6 border-t pt-6">
      <div class="space-y-1">
        <UiLabel for="company-active">Empresa activa</UiLabel>
        <p class="max-w-lg text-sm text-muted-foreground">Las empresas inactivas conservan su información y dejan de aparecer en el selector de trabajo.</p>
      </div>
      <UiSwitch id="company-active" v-model="form.active" :disabled="busy" />
    </div>
    <p v-if="message" role="alert" class="text-sm text-destructive">{{ message }}</p>
    <div class="flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:justify-end">
      <UiButton type="button" variant="outline" :disabled="busy" @click="emit('cancel')">Cancelar</UiButton>
      <UiButton type="submit" :disabled="busy || rucLoading">{{ busy ? 'Guardando…' : company ? 'Guardar cambios' : 'Crear empresa' }}</UiButton>
    </div>
  </form>
</template>
