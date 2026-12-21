<script setup lang="ts">
import Publications from '~/components/communications/Publications.vue'
definePageMeta({ middleware: 'auth', title: 'Mis encuestas' })
const { activeCompany, error, status } = useCompanies()
</script>
<template>
  <Publications v-if="activeCompany" :key="activeCompany.id" :company-id="activeCompany.id" title="Mis encuestas" :manage="false" :survey="true" />
  <p v-else-if="error" role="alert">No se pudieron cargar las empresas.</p>
  <UiEmpty v-else-if="status === 'success'"><UiEmptyTitle>Selecciona una empresa activa</UiEmptyTitle></UiEmpty>
  <UiSkeleton v-else class="h-40" />
</template>
