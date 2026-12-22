<script setup lang="ts">
import { Building2Icon, LayoutDashboardIcon, UsersRoundIcon } from '@lucide/vue'
import NavMain from '~/components/sidebar/NavMain.vue'
import NavUser from '~/components/sidebar/NavUser.vue'
import TeamSwitcher from '~/components/sidebar/TeamSwitcher.vue'
import { useSidebar } from '~/components/ui/sidebar'

const { hasRole, hasPermission, token } = useAuth()
const { activeCompany } = useCompanies()
const companyId = computed(() => activeCompany.value?.id)
const { data: pending } = useAsyncData('pending-hires', async () => {
  if (!companyId.value) return { companyId: '', count: 0 }
  return $fetch(`/api/rrhh/seleccion/hiring/${companyId.value}/count`, { headers: { authorization: `Bearer ${token.value}` } })
}, { server: false, watch: [companyId] })
const { setOpenMobile } = useSidebar()
const route = useRoute()
const { data: inbox } = useAsyncData('pending-communications', async () => {
  if (!companyId.value) return { companyId: '', survey: 0, notice: 0 }
  return $fetch(`/api/rrhh/comunicaciones/${companyId.value}/pending`, { headers: { authorization: `Bearer ${token.value}` } })
}, { server: false, watch: [companyId, () => route.path] })
const canManageUsers = computed(() => hasRole('admin') || hasPermission('admin'))
const pendingCount = computed(() => pending.value?.companyId === companyId.value ? pending.value?.count : 0)
watch(() => route.fullPath, () => setOpenMobile(false))
</script>

<template>
  <UiSidebar collapsible="icon">
    <UiSidebarHeader>
      <TeamSwitcher />
    </UiSidebarHeader>
    <UiSidebarContent>
      <UiSidebarGroup>
        <UiSidebarMenu>
          <UiSidebarMenuItem>
            <UiSidebarMenuButton as-child :is-active="route.path === '/dashboard'" tooltip="Dashboard">
              <NuxtLink to="/dashboard" @click="setOpenMobile(false)">
                <LayoutDashboardIcon aria-hidden="true" />
                <span>Dashboard</span>
              </NuxtLink>
            </UiSidebarMenuButton>
          </UiSidebarMenuItem>
        </UiSidebarMenu>
      </UiSidebarGroup>
      <NavMain :pending-count="pendingCount" :inbox="inbox?.companyId === companyId ? inbox : undefined" />
      <UiSidebarGroup>
        <UiSidebarGroupLabel>Administración</UiSidebarGroupLabel>
        <UiSidebarMenu>
          <UiSidebarMenuItem>
            <UiSidebarMenuButton as-child :is-active="route.path.startsWith('/empresas')" tooltip="Empresas">
              <NuxtLink to="/empresas" @click="setOpenMobile(false)">
                <Building2Icon aria-hidden="true" />
                <span>Empresas</span>
              </NuxtLink>
            </UiSidebarMenuButton>
          </UiSidebarMenuItem>
          <UiSidebarMenuItem v-if="canManageUsers">
            <UiSidebarMenuButton as-child :is-active="route.path === '/users'" tooltip="Usuarios">
              <NuxtLink to="/users" @click="setOpenMobile(false)">
                <UsersRoundIcon aria-hidden="true" />
                <span>Usuarios</span>
              </NuxtLink>
            </UiSidebarMenuButton>
          </UiSidebarMenuItem>
        </UiSidebarMenu>
      </UiSidebarGroup>
    </UiSidebarContent>
    <UiSidebarFooter>
      <NavUser />
    </UiSidebarFooter>
    <UiSidebarRail aria-label="Expandir o contraer navegación" title="Expandir o contraer navegación" />
  </UiSidebar>
</template>
