<script setup lang="ts">
import { Empty as UiEmpty, EmptyHeader as UiEmptyHeader, EmptyTitle as UiEmptyTitle, EmptyDescription as UiEmptyDescription } from '~/components/ui/empty'
import { Building2Icon } from '@lucide/vue'

definePageMeta({ middleware: 'auth', title: 'Convocatorias' })
useHead({ title: 'Convocatorias · Talento Humano' })
const { activeCompany, status, error } = useCompanies()
</script>

<template>
  <div class="space-y-6">
    <RecruitmentOpenings v-if="activeCompany" :key="activeCompany.id" :company-id="activeCompany.id" />
    <p v-else-if="error" role="alert">No se pudieron cargar las empresas.</p>
    <UiEmpty v-else-if="status === 'success'" class="items-center border border-dashed py-14 text-center">
      <Building2Icon class="size-9 text-muted-foreground" />
      <UiEmptyHeader>
        <UiEmptyTitle>Necesitas una empresa activa</UiEmptyTitle>
        <UiEmptyDescription>Activa o registra una empresa con sede para crear convocatorias.</UiEmptyDescription>
      </UiEmptyHeader>
      <UiButton as-child><NuxtLink to="/empresas">Gestionar empresas</NuxtLink></UiButton>
    </UiEmpty>
    <UiSkeleton v-else class="h-44" />
  </div>
</template>
