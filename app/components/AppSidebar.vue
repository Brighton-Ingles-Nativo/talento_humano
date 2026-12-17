<script setup lang="ts">
import { BookUserIcon, BriefcaseIcon, Building2Icon, LayoutDashboardIcon, UserRoundCheckIcon, UsersRoundIcon } from '@lucide/vue'
import NavMain from '~/components/sidebar/NavMain.vue'
import NavUser from '~/components/sidebar/NavUser.vue'
import TeamSwitcher from '~/components/sidebar/TeamSwitcher.vue'
import { useSidebar } from '~/components/ui/sidebar'

const { hasRole, hasPermission, token } = useAuth()
const { activeCompany } = useCompanies()
const companyId = computed(() => activeCompany.value?.id)
const { data: pending } = useAsyncData('pending-hires', async () => {
  if (!companyId.value) return { companyId: '', count: 0 }
  return $fetch(`/api/hiring/${companyId.value}/count`, { headers: { authorization: `Bearer ${token.value}` } })
}, { server: false, watch: [companyId] })
const { setOpenMobile } = useSidebar()
const route = useRoute()
const canManageUsers = computed(() => hasRole('admin') || hasPermission('admin'))
const navigation = [
  {
    title: 'Mi cuenta',
    url: '/dashboard',
    icon: LayoutDashboardIcon,
    isActive: true,
    items: [
      { title: 'Dashboard', url: '/dashboard' },
      { title: 'Mi Perfil', url: '/profile' },
    ],
  },
]

watch(() => route.fullPath, () => setOpenMobile(false))
</script>

<template>
  <UiSidebar collapsible="icon">
    <UiSidebarHeader>
      <TeamSwitcher />
    </UiSidebarHeader>
    <UiSidebarContent>
      <NavMain :items="navigation" />
      <UiSidebarGroup>
        <UiSidebarGroupLabel>Selección de personal</UiSidebarGroupLabel>
        <UiSidebarMenu>
          <UiSidebarMenuItem>
            <UiSidebarMenuButton as-child :is-active="route.path === '/seleccion/convocatorias'" tooltip="Convocatorias">
              <NuxtLink to="/seleccion/convocatorias"><BriefcaseIcon aria-hidden="true" /> Convocatorias</NuxtLink>
            </UiSidebarMenuButton>
          </UiSidebarMenuItem>
          <UiSidebarMenuItem>
            <UiSidebarMenuButton as-child :is-active="route.path === '/seleccion/postulaciones'" tooltip="Postulaciones">
              <NuxtLink to="/seleccion/postulaciones"><UsersRoundIcon aria-hidden="true" /> Postulaciones</NuxtLink>
            </UiSidebarMenuButton>
          </UiSidebarMenuItem>
          <UiSidebarMenuItem>
            <UiSidebarMenuButton as-child :is-active="route.path === '/seleccion/banco-de-talentos'" tooltip="Banco de talentos">
              <NuxtLink to="/seleccion/banco-de-talentos"><BookUserIcon aria-hidden="true" /> Banco de talentos</NuxtLink>
            </UiSidebarMenuButton>
          </UiSidebarMenuItem>
          <UiSidebarMenuItem>
            <UiSidebarMenuButton as-child :is-active="route.path === '/seleccion/contrataciones'" tooltip="Contrataciones">
              <NuxtLink to="/seleccion/contrataciones"><UserRoundCheckIcon aria-hidden="true" /> Contrataciones</NuxtLink>
            </UiSidebarMenuButton>
            <UiSidebarMenuBadge v-if="pending && pending.companyId === companyId && pending.count" class="bg-sidebar-accent" title="Pendientes de contratación">{{ pending.count }}</UiSidebarMenuBadge>
          </UiSidebarMenuItem>
        </UiSidebarMenu>
      </UiSidebarGroup>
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
