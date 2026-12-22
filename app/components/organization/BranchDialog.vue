<script setup lang="ts">
import type { Branch, BranchInput } from '#shared/types/company'
import { validateOrganization } from '#shared/utils/company-validation'
import { toast } from 'vue-sonner'

const props = defineProps<{ companyId: string, branch?: Branch }>()
const emit = defineEmits<{ saved: [], close: [] }>()
const form = reactive<BranchInput>({
  code: props.branch?.code ?? '', name: props.branch?.name ?? '', address: props.branch?.address ?? '',
  department: props.branch?.department ?? '', province: props.branch?.province ?? '', district: props.branch?.district ?? '',
  phone: props.branch?.phone ?? '', isMain: props.branch?.isMain ?? false, active: props.branch?.active ?? true,
})
const { busy, errors, message, save } = useOrganizationRequest()

async function submit() {
  errors.value = validateOrganization(form, 'branch')
  message.value = ''
  if (Object.keys(errors.value).length) { document.getElementById(`branch-${Object.keys(errors.value)[0]}`)?.focus(); return }
  const base = `/api/core/companies/${props.companyId}/branches`
  const branch = await save<Branch>(props.branch ? `${base}/${props.branch.id}` : base, props.branch ? 'PUT' : 'POST', { ...form })
  if (branch) { toast.success(props.branch ? 'Sede actualizada.' : 'Sede creada.'); emit('saved') }
}
</script>

<template>
  <UiDialog :open="true" @update:open="!$event && !busy && emit('close')">
    <UiDialogContent class="max-h-[90dvh] overflow-y-auto sm:max-w-2xl" :show-close-button="!busy" @interact-outside.prevent>
      <UiDialogHeader>
        <UiDialogTitle>{{ branch ? 'Editar sede' : 'Nueva sede' }}</UiDialogTitle>
        <UiDialogDescription>Registra una ubicación de esta empresa. El código y el nombre son obligatorios.</UiDialogDescription>
      </UiDialogHeader>
      <form class="space-y-6" novalidate @submit.prevent="submit">
        <fieldset :disabled="busy" class="grid gap-5 sm:grid-cols-2 disabled:opacity-70">
          <legend class="sr-only">Datos de la sede</legend>
          <div class="space-y-2">
            <UiLabel for="branch-code">Código <span aria-hidden="true">*</span></UiLabel>
            <UiInput id="branch-code" v-model="form.code" maxlength="30" required class="uppercase" :aria-invalid="!!errors.code" />
            <p v-if="errors.code" class="text-sm text-destructive">{{ errors.code }}</p>
          </div>
          <div class="space-y-2">
            <UiLabel for="branch-name">Nombre de la sede <span aria-hidden="true">*</span></UiLabel>
            <UiInput id="branch-name" v-model="form.name" maxlength="200" required :aria-invalid="!!errors.name" />
            <p v-if="errors.name" class="text-sm text-destructive">{{ errors.name }}</p>
          </div>
          <OrganizationAddressFields :model-value="form" prefix="branch" :errors="errors" @update:model-value="Object.assign(form, $event)" />
          <div class="space-y-2 sm:col-span-2">
            <UiLabel for="branch-phone">Teléfono de contacto</UiLabel>
            <UiInput id="branch-phone" :model-value="form.phone ?? ''" type="tel" maxlength="30" :aria-invalid="!!errors.phone" @update:model-value="form.phone = String($event)" />
            <p v-if="errors.phone" class="text-sm text-destructive">{{ errors.phone }}</p>
          </div>
        </fieldset>
        <div class="space-y-5 border-t pt-5">
          <div class="flex items-start gap-3">
            <UiCheckbox id="branch-isMain" v-model="form.isMain" :disabled="busy" :aria-invalid="!!errors.isMain" />
            <div class="space-y-1">
              <UiLabel for="branch-isMain">Sede principal</UiLabel>
              <p class="text-sm text-muted-foreground">Si existe otra sede principal, esta la reemplazará.</p>
              <p v-if="errors.isMain" class="text-sm text-destructive">{{ errors.isMain }}</p>
            </div>
          </div>
          <div class="flex items-center justify-between gap-4">
            <UiLabel for="branch-active">Sede activa</UiLabel>
            <UiSwitch id="branch-active" v-model="form.active" :disabled="busy" />
          </div>
          <p class="text-sm text-muted-foreground">Desactivar la sede conserva su información.</p>
        </div>
        <p v-if="message" role="alert" class="text-sm text-destructive">{{ message }}</p>
        <UiDialogFooter>
          <UiButton type="button" variant="outline" :disabled="busy" @click="emit('close')">Cancelar</UiButton>
          <UiButton type="submit" :disabled="busy">{{ busy ? 'Guardando…' : branch ? 'Guardar cambios' : 'Crear sede' }}</UiButton>
        </UiDialogFooter>
      </form>
    </UiDialogContent>
  </UiDialog>
</template>
