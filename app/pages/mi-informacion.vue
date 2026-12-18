<script setup lang="ts">
import LaborDesk from '~/components/payroll/LaborDesk.vue'
definePageMeta({ middleware: 'auth', title: 'Mi información laboral' })
const { activeCompany, status, error } = useCompanies()
</script>
<template>
  <LaborDesk v-if="activeCompany" :key="activeCompany.id" :company-id="activeCompany.id" section="personal" />
  <p v-else-if="error" role="alert">No se pudieron cargar las empresas.</p>
  <UiEmpty v-else-if="status === 'success'"><UiEmptyTitle>Selecciona una empresa activa</UiEmptyTitle></UiEmpty>
  <UiSkeleton v-else class="h-36" />
</template>
