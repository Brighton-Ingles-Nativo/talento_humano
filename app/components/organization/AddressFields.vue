<script setup lang="ts">
import type { OrganizationAddress } from '#shared/types/company'
import type { OrganizationErrors } from '#shared/utils/company-validation'
const model = defineModel<OrganizationAddress>({ required: true })
defineProps<{ prefix: string, fiscal?: boolean, errors: OrganizationErrors }>()
const locations = [
  { key: 'department' as const, label: 'Departamento' },
  { key: 'province' as const, label: 'Provincia' },
  { key: 'district' as const, label: 'Distrito' },
]
</script>

<template>
  <div class="space-y-2 sm:col-span-2">
    <UiLabel :for="`${prefix}-address`">{{ fiscal ? 'Dirección fiscal' : 'Dirección de la sede' }}</UiLabel>
    <UiInput :id="`${prefix}-address`" :model-value="model.address ?? ''" maxlength="250" autocomplete="street-address" :aria-invalid="!!errors.address" @update:model-value="model.address = String($event)" />
    <p v-if="errors.address" class="text-sm text-destructive">{{ errors.address }}</p>
  </div>
  <div class="grid gap-5 sm:col-span-2 sm:grid-cols-3">
    <div v-for="location in locations" :key="location.key" class="space-y-2">
      <UiLabel :for="`${prefix}-${location.key}`">{{ location.label }}</UiLabel>
      <UiInput :id="`${prefix}-${location.key}`" :model-value="model[location.key] ?? ''" maxlength="100" :aria-invalid="!!errors[location.key]" @update:model-value="model[location.key] = String($event)" />
      <p v-if="errors[location.key]" class="text-sm text-destructive">{{ errors[location.key] }}</p>
    </div>
  </div>
</template>
