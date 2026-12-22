<script setup lang="ts">
definePageMeta({ layout: false })
useHead({ title: 'Ofertas laborales · Talento Humano' })
const { data, error } = await useFetch('/api/rrhh/seleccion/jobs')
</script>

<template>
  <main class="mx-auto max-w-3xl space-y-5 px-5 py-12">
    <header class="flex items-center justify-between gap-3">
      <h1 class="text-3xl font-semibold">Ofertas laborales</h1>
      <AppThemeMenu />
    </header>
    <p v-if="error" role="alert">No se pudieron cargar las ofertas.</p>
    <p v-else-if="!data?.length">Por ahora no hay convocatorias abiertas.</p>
    <UiCard v-for="job in data" :key="job.id" class="wrap-anywhere">
      <UiCardHeader>
        <UiCardTitle><h2>{{ job.title }}</h2></UiCardTitle>
        <UiCardDescription>{{ job.branch.company.legalName }} · {{ job.branch.name }} · {{ job.area }}</UiCardDescription>
        <UiCardAction><UiBadge variant="secondary">{{ job.vacancies }} {{ job.vacancies === 1 ? 'vacante' : 'vacantes' }}</UiBadge></UiCardAction>
      </UiCardHeader>
      <UiCardContent class="space-y-2">
        <h3 class="font-medium">Requisitos</h3>
        <p class="whitespace-pre-wrap">{{ job.requirements }}</p>
      </UiCardContent>
      <UiCardFooter class="justify-end">
        <RecruitmentApply :opening-id="job.id" :title="job.title" :company="job.branch.company.legalName" />
      </UiCardFooter>
    </UiCard>
  </main>
</template>
