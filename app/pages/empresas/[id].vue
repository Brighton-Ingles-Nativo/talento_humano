<script setup lang="ts">
import type { Company, CompanyDetail } from '#shared/types/company'
import { ArrowLeftIcon } from '@lucide/vue'
import { Badge as UiBadge } from '~/components/ui/badge'

definePageMeta({ middleware: 'auth', title: 'Ficha de empresa' })
const route = useRoute()
const { token } = useAuth()
const { refresh: refreshCompanies } = useCompanies()
const id = String(route.params.id)
const { data, error, status, refresh } = await useFetch<CompanyDetail>(`/api/core/companies/${id}`, {
  key: `company:${id}`, headers: { authorization: `Bearer ${token.value}` },
})
if (error.value?.statusCode === 404) throw createError({ statusCode: 404, statusMessage: 'No se encontró la empresa.' })
useHead({ title: () => `${data.value?.company.tradeName || data.value?.company.legalName || 'Empresa'} · Talento Humano` })

async function updated(company: Company) {
  if (data.value) data.value.company = company
  await refreshCompanies()
}

async function branchesChanged() {
  await Promise.all([refresh(), refreshCompanies()])
}
</script>

<template>
  <div class="space-y-6">
    <UiButton as-child variant="ghost" class="-ml-3"><NuxtLink to="/empresas"><ArrowLeftIcon aria-hidden="true" /> Empresas</NuxtLink></UiButton>
    <div v-if="status === 'pending' && !data" role="status" aria-label="Cargando empresa" class="space-y-4"><UiSkeleton class="h-16 w-full" /><UiSkeleton class="h-80 w-full" /></div>
    <div v-else-if="error" role="alert" class="space-y-3 rounded-xl border p-6"><p>No se pudo cargar la empresa.</p><UiButton variant="outline" @click="refresh()">Reintentar</UiButton></div>
    <template v-else-if="data">
      <header class="flex items-center gap-4">
        <OrganizationCompanyAvatar :name="data.company.tradeName || data.company.legalName" :logo-url="data.company.logoUrl" class="size-14 [&_svg]:size-6" />
        <div class="min-w-0 space-y-2">
          <h1 class="break-words text-2xl font-semibold tracking-tight">{{ data.company.tradeName || data.company.legalName }}</h1>
          <div class="flex flex-wrap items-center gap-3"><p class="text-sm text-muted-foreground tabular-nums">RUC {{ data.company.ruc }}</p><UiBadge :variant="data.company.active ? 'secondary' : 'outline'">{{ data.company.active ? 'Activa' : 'Inactiva' }}</UiBadge></div>
        </div>
      </header>
      <UiTabs :default-value="route.query.tab === 'areas' ? 'areas' : 'general'" class="space-y-6">
        <UiTabsList class="h-auto max-w-full flex-wrap" aria-label="Información de la empresa">
          <UiTabsTrigger value="general">Datos generales</UiTabsTrigger>
          <UiTabsTrigger value="branches">Sedes <span class="ml-1 text-muted-foreground">({{ data.branches.length }})</span></UiTabsTrigger>
          <UiTabsTrigger value="areas">Áreas</UiTabsTrigger>
        </UiTabsList>
        <UiTabsContent value="general" class="space-y-8">
          <OrganizationCompanyForm :key="data.company.id" :company="data.company" @saved="updated" @cancel="navigateTo('/empresas')" />
          <OrganizationCompanyLogo :company="data.company" @updated="updated" />
        </UiTabsContent>
        <UiTabsContent value="branches"><OrganizationBranchList :company-id="data.company.id" :branches="data.branches" @changed="branchesChanged" /></UiTabsContent>
        <UiTabsContent value="areas">
          <OrganizationAreaList :company-id="id" :branches="data.branches" @changed="refresh()" />
        </UiTabsContent>
      </UiTabs>
    </template>
  </div>
</template>
