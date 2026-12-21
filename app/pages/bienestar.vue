<script setup lang="ts">
import Activities from '~/components/wellness/Activities.vue'
definePageMeta({ middleware: 'auth', title: 'Actividades de bienestar' })
const { activeCompany, error, status } = useCompanies()
</script>
<template>
  <Activities v-if="activeCompany" :key="activeCompany.id" :company-id="activeCompany.id" />
  <p v-else-if="error" role="alert">No se pudieron cargar las empresas.</p>
  <UiEmpty v-else-if="status === 'success'"><UiEmptyTitle>Selecciona una empresa activa</UiEmptyTitle></UiEmpty>
  <UiSkeleton v-else class="h-40" />
</template>
