<script setup lang="ts">
definePageMeta({ middleware: 'auth', title: 'Mis cursos' })
useHead({ title: 'Mis cursos · Talento Humano' })
const { activeCompany, status, error } = useCompanies()
</script>

<template>
  <TrainingCatalog v-if="activeCompany" :key="activeCompany.id" :company-id="activeCompany.id" learning />
  <p v-else-if="error" role="alert">No se pudieron cargar las empresas.</p>
  <UiEmpty v-else-if="status === 'success'"><UiEmptyTitle>Selecciona una empresa activa</UiEmptyTitle></UiEmpty>
  <UiSkeleton v-else class="h-40" />
</template>
