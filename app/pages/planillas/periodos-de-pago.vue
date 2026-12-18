<script setup lang="ts">
definePageMeta({ middleware: 'auth', title: 'Periodos de pago' })
useHead({ title: 'Periodos de pago · Talento Humano' })
const { activeCompany, status, error } = useCompanies()
</script>

<template>
  <PayrollPayPeriods v-if="activeCompany" :key="activeCompany.id" :company-id="activeCompany.id" />
  <p v-else-if="error" role="alert">No se pudieron cargar las empresas.</p>
  <UiEmpty v-else-if="status === 'success'"><UiEmptyTitle>Selecciona una empresa activa</UiEmptyTitle></UiEmpty>
  <UiSkeleton v-else class="h-40" />
</template>
