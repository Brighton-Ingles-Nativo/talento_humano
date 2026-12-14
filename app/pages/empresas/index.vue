<script setup lang="ts">
import { ArrowRightIcon, Building2Icon, PlusIcon, SearchIcon } from '@lucide/vue'
import { Badge as UiBadge } from '~/components/ui/badge'

definePageMeta({ middleware: 'auth', title: 'Empresas' })
useHead({ title: 'Empresas · Talento Humano' })
const { data: companies, status, error, refresh } = useCompanies()
const { search, state, page, pageSize, filtered, visible } = useOrganizationList(companies, company => `${company.ruc} ${company.legalName} ${company.tradeName ?? ''}`)
</script>

<template>
  <div class="space-y-6">
    <header class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div class="space-y-2">
        <h1 class="text-2xl font-semibold tracking-tight">Empresas</h1>
        <p class="max-w-2xl text-sm text-muted-foreground">Administra los datos de las empresas atendidas por Recursos Humanos y sus sedes.</p>
      </div>
      <UiButton as-child class="shrink-0"><NuxtLink to="/empresas/nueva"><PlusIcon aria-hidden="true" /> Nueva empresa</NuxtLink></UiButton>
    </header>
    <div class="flex flex-col gap-3 sm:flex-row">
      <div class="min-w-0 flex-1 sm:max-w-md">
        <UiLabel for="company-search" class="sr-only">Buscar empresas</UiLabel>
        <UiInputGroup>
          <UiInputGroupInput id="company-search" v-model="search" placeholder="Buscar por nombre o RUC…" />
          <UiInputGroupAddon><SearchIcon class="size-4" aria-hidden="true" /></UiInputGroupAddon>
        </UiInputGroup>
      </div>
      <UiLabel for="company-filter" class="sr-only">Filtrar empresas por estado</UiLabel>
      <UiSelect v-model="state">
        <UiSelectTrigger id="company-filter" class="w-full sm:w-44"><UiSelectValue placeholder="Todos los estados" /></UiSelectTrigger>
        <UiSelectContent>
          <UiSelectItem value="all">Todos los estados</UiSelectItem>
          <UiSelectItem value="active">Activas</UiSelectItem>
          <UiSelectItem value="inactive">Inactivas</UiSelectItem>
        </UiSelectContent>
      </UiSelect>
    </div>
    <div v-if="status === 'pending' && !companies.length" class="space-y-3" role="status" aria-label="Cargando empresas">
      <UiSkeleton v-for="row in 4" :key="row" class="h-20 w-full" />
    </div>
    <div v-else-if="error" class="space-y-3 rounded-xl border p-6" role="alert">
      <p class="text-sm">No se pudieron cargar las empresas.</p>
      <UiButton variant="outline" @click="refresh()">Reintentar</UiButton>
    </div>
    <div v-else-if="!companies.length" class="flex flex-col items-center gap-4 rounded-xl border border-dashed px-6 py-16 text-center">
      <Building2Icon class="size-9 text-muted-foreground" aria-hidden="true" />
      <div class="space-y-2"><h2 class="text-lg font-semibold">Registra la primera empresa</h2><p class="max-w-md text-sm text-muted-foreground">Comienza con su RUC y razón social. Puedes completar sus datos y agregar sedes después.</p></div>
      <UiButton as-child variant="outline"><NuxtLink to="/empresas/nueva">Crear empresa <ArrowRightIcon aria-hidden="true" /></NuxtLink></UiButton>
    </div>
    <template v-else>
      <div class="overflow-hidden rounded-xl border">
        <UiTable>
          <UiTableHeader><UiTableRow><UiTableHead class="pl-4">Empresa</UiTableHead><UiTableHead>RUC</UiTableHead><UiTableHead>Sedes</UiTableHead><UiTableHead>Estado</UiTableHead><UiTableHead class="pr-4 text-right"><span class="sr-only">Acciones</span></UiTableHead></UiTableRow></UiTableHeader>
          <UiTableBody>
            <UiTableRow v-for="company in visible" :key="company.id">
              <UiTableCell class="min-w-64 py-4 pl-4">
                <div class="flex items-center gap-3">
                  <OrganizationCompanyAvatar :name="company.tradeName || company.legalName" :logo-url="company.logoUrl" />
                  <div class="min-w-0"><NuxtLink :to="`/empresas/${company.id}`" class="font-medium underline-offset-4 hover:underline focus-visible:underline">{{ company.tradeName || company.legalName }}</NuxtLink><p v-if="company.tradeName" class="mt-1 max-w-sm whitespace-normal text-sm text-muted-foreground">{{ company.legalName }}</p></div>
                </div>
              </UiTableCell>
              <UiTableCell class="tabular-nums">{{ company.ruc }}</UiTableCell>
              <UiTableCell class="tabular-nums">{{ company.branchCount }}</UiTableCell>
              <UiTableCell><UiBadge :variant="company.active ? 'secondary' : 'outline'">{{ company.active ? 'Activa' : 'Inactiva' }}</UiBadge></UiTableCell>
              <UiTableCell class="pr-4 text-right"><UiButton as-child variant="ghost"><NuxtLink :to="`/empresas/${company.id}`" :aria-label="`Ver ficha de ${company.tradeName || company.legalName}`">Ver ficha <ArrowRightIcon aria-hidden="true" /></NuxtLink></UiButton></UiTableCell>
            </UiTableRow>
            <UiTableRow v-if="!filtered.length"><UiTableCell :colspan="5" class="py-12 text-center text-muted-foreground">No hay empresas que coincidan con la búsqueda.</UiTableCell></UiTableRow>
          </UiTableBody>
        </UiTable>
      </div>
      <OrganizationListPagination v-model="page" :total="filtered.length" :page-size="pageSize" />
    </template>
  </div>
</template>
