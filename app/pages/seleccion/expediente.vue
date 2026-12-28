<script setup lang="ts">
definePageMeta({ middleware: 'auth', title: 'Expediente laboral' })
const { activeCompany, status, error } = useCompanies()
</script>
<template>
  <RecruitmentLaborRecords v-if="activeCompany" :key="activeCompany.id" :company-id="activeCompany.id" />
  <p v-else-if="error" role="alert">No se pudieron cargar las empresas.</p>
  <UiEmpty v-else-if="status === 'success'"><UiEmptyTitle>Selecciona una empresa activa</UiEmptyTitle></UiEmpty>
  <UiSkeleton v-else class="h-36" />
</template>
