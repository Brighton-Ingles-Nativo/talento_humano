<script setup lang="ts">
import { CheckIcon, ChevronsUpDownIcon, PlusIcon, SettingsIcon } from '@lucide/vue'
import { useSidebar } from '~/components/ui/sidebar'

const { isMobile, setOpenMobile } = useSidebar()
const { activeCompany, activeCompanies, status, error, refresh, selectCompany } = useCompanies()
</script>

<template>
  <UiSidebarMenu>
    <UiSidebarMenuItem>
      <UiDropdownMenu>
        <UiDropdownMenuTrigger as-child>
          <UiSidebarMenuButton size="lg" class="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground" :aria-label="activeCompany ? `Empresa actual: ${activeCompany.tradeName || activeCompany.legalName}` : 'Seleccionar empresa'">
            <OrganizationCompanyAvatar :name="activeCompany?.tradeName || activeCompany?.legalName || 'Empresa'" :logo-url="activeCompany?.logoUrl" class="size-8 [&_svg]:size-4" />
            <div class="grid flex-1 text-left text-sm leading-tight">
              <span class="truncate font-medium">{{ activeCompany?.tradeName || activeCompany?.legalName || (status === 'pending' ? 'Cargando empresas…' : 'Seleccionar empresa') }}</span>
              <span class="truncate text-xs">Talento Humano</span>
            </div>
            <ChevronsUpDownIcon class="ml-auto size-4" aria-hidden="true" />
          </UiSidebarMenuButton>
        </UiDropdownMenuTrigger>
        <UiDropdownMenuContent class="min-w-64 max-w-80 rounded-lg" align="start" :side="isMobile ? 'bottom' : 'right'" :side-offset="4">
          <UiDropdownMenuLabel class="text-xs text-muted-foreground">Empresas</UiDropdownMenuLabel>
          <div class="max-h-64 overflow-y-auto">
            <UiDropdownMenuItem v-for="company in activeCompanies" :key="company.id" class="gap-2 p-2" @select="selectCompany(company.id)">
              <OrganizationCompanyAvatar :name="company.tradeName || company.legalName" :logo-url="company.logoUrl" class="size-7 [&_svg]:size-3.5" />
              <span class="min-w-0 flex-1 truncate">{{ company.tradeName || company.legalName }}</span>
              <CheckIcon v-if="company.id === activeCompany?.id" class="ml-auto size-4" aria-label="Empresa seleccionada" />
            </UiDropdownMenuItem>
          </div>
          <UiDropdownMenuItem v-if="error" @select="refresh()">No se pudieron cargar. Reintentar</UiDropdownMenuItem>
          <p v-else-if="!activeCompanies.length" class="px-2 py-3 text-sm text-muted-foreground">{{ status === 'pending' ? 'Cargando empresas…' : 'No hay empresas activas registradas.' }}</p>
          <UiDropdownMenuSeparator />
          <UiDropdownMenuItem as-child class="gap-2 p-2">
            <NuxtLink to="/empresas" @click="setOpenMobile(false)"><SettingsIcon class="size-4" aria-hidden="true" /> Administrar empresas</NuxtLink>
          </UiDropdownMenuItem>
          <UiDropdownMenuItem as-child class="gap-2 p-2">
            <NuxtLink to="/empresas/nueva" @click="setOpenMobile(false)"><PlusIcon class="size-4" aria-hidden="true" /> Nueva empresa</NuxtLink>
          </UiDropdownMenuItem>
        </UiDropdownMenuContent>
      </UiDropdownMenu>
    </UiSidebarMenuItem>
  </UiSidebarMenu>
</template>
