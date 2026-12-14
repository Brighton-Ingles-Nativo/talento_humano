<script setup lang="ts">
import type { Company } from '#shared/types/company'
import { ArrowLeftIcon } from '@lucide/vue'
definePageMeta({ middleware: 'auth', title: 'Nueva empresa' })
useHead({ title: 'Nueva empresa · Talento Humano' })
const { refresh } = useCompanies()
async function created(company: Company) {
  await refresh()
  await navigateTo(`/empresas/${company.id}`)
}
</script>

<template>
  <div class="mx-auto w-full max-w-3xl space-y-6">
    <UiButton as-child variant="ghost" class="-ml-3"><NuxtLink to="/empresas"><ArrowLeftIcon aria-hidden="true" /> Empresas</NuxtLink></UiButton>
    <header class="space-y-2"><h1 class="text-2xl font-semibold tracking-tight">Nueva empresa</h1><p class="max-w-2xl text-sm text-muted-foreground">Registra la empresa. Al guardar podrás agregar su logo y sus sedes.</p></header>
    <OrganizationCompanyForm @saved="created" @cancel="navigateTo('/empresas')" />
  </div>
</template>
