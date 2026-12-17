<script setup lang="ts">
definePageMeta({ middleware: 'auth', title: 'Horarios y turnos' })
useHead({ title: 'Horarios y turnos · Talento Humano' })
const { activeCompany, status, error } = useCompanies()
</script>

<template>
  <PayrollPlanner v-if="activeCompany" :key="activeCompany.id" :company-id="activeCompany.id" />
  <p v-else-if="error" role="alert">No se pudieron cargar las empresas.</p>
  <UiEmpty v-else-if="status === 'success'">
    <UiEmptyTitle>Selecciona una empresa activa</UiEmptyTitle>
    <UiButton as-child><NuxtLink to="/empresas">Gestionar empresas</NuxtLink></UiButton>
  </UiEmpty>
  <UiSkeleton v-else class="h-40" />
</template>
