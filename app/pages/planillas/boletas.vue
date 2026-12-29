<script setup lang="ts">
useHead({ title: 'Boletas de pago · Talento Humano' })
definePageMeta({ middleware: 'auth', title: 'Boletas de pago' })
const route = useRoute()
const { activeCompany, status, error } = useCompanies()
</script>
<template>
  <PayrollPayslips v-if="activeCompany" :key="activeCompany.id + route.fullPath" :company-id="activeCompany.id" />
  <p v-else-if="error" role="alert">No se pudieron cargar las empresas.</p>
  <UiEmpty v-else-if="status === 'success'"><UiEmptyTitle>Selecciona una empresa activa</UiEmptyTitle></UiEmpty>
  <UiSkeleton v-else class="h-36" />
</template>
