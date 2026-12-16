<script setup lang="ts">
definePageMeta({ middleware: 'auth', title: 'Contrataciones' })
useHead({ title: 'Contrataciones · Talento Humano' })
const { activeCompany, status, error, refresh } = useCompanies()
</script>

<template>
  <RecruitmentHiringBoard v-if="activeCompany" :key="activeCompany.id" :company-id="activeCompany.id" />
  <UiEmpty v-else-if="error">
    <UiEmptyTitle>No se pudieron cargar las empresas</UiEmptyTitle>
    <UiButton variant="outline" @click="refresh()">Reintentar</UiButton>
  </UiEmpty>
  <UiEmpty v-else-if="status === 'success'">
    <UiEmptyTitle>Selecciona una empresa activa</UiEmptyTitle>
    <UiButton as-child><NuxtLink to="/empresas">Gestionar empresas</NuxtLink></UiButton>
  </UiEmpty>
  <UiSkeleton v-else class="h-40" />
</template>
