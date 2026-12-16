<script setup lang="ts">
import { BriefcaseIcon, Building2Icon, LayoutDashboardIcon, UsersRoundIcon } from '@lucide/vue'
import NavMain from '~/components/sidebar/NavMain.vue'
import NavUser from '~/components/sidebar/NavUser.vue'
import TeamSwitcher from '~/components/sidebar/TeamSwitcher.vue'
import { useSidebar } from '~/components/ui/sidebar'

const { hasRole, hasPermission } = useAuth()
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
