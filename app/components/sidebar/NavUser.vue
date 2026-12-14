<script setup lang="ts">
import { BadgeCheckIcon, ChevronsUpDownIcon, LoaderCircleIcon, LockKeyholeIcon, LogOutIcon, UsersRoundIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { useSidebar } from '~/components/ui/sidebar'

const { user, logout, hasRole, hasPermission } = useAuth()
const { isMobile, setOpenMobile } = useSidebar()
const router = useRouter()
const loggingOut = ref(false)
const displayName = computed(() => user.value?.name || user.value?.username || 'Usuario')
const canManageUsers = computed(() => hasRole('admin') || hasPermission('admin'))

async function handleLogout() {
  if (loggingOut.value) return
  loggingOut.value = true
  try {
    const request = logout()
    setOpenMobile(false)
    await router.replace('/login')
    await request
  }
  catch {
    toast.error('No se pudo cerrar la sesión. Inténtalo de nuevo.')
  }
  finally {
    loggingOut.value = false
  }
}
</script>

<template>
  <UiSidebarMenu>
    <UiSidebarMenuItem>
      <UiDropdownMenu>
        <UiDropdownMenuTrigger as-child>
          <UiSidebarMenuButton size="lg" class="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground" :disabled="loggingOut" :aria-label="`Abrir menú de ${displayName}`">
            <AppUserAvatar :name="displayName" :src="user?.pic_user" shape="square" class="size-8" />
            <div class="grid flex-1 text-left text-sm leading-tight">
              <span class="truncate font-medium">{{ displayName }}</span>
              <span class="truncate text-xs">{{ user?.email }}</span>
            </div>
            <ChevronsUpDownIcon class="ml-auto size-4" aria-hidden="true" />
          </UiSidebarMenuButton>
        </UiDropdownMenuTrigger>
        <UiDropdownMenuContent class="min-w-56 rounded-lg" :side="isMobile ? 'bottom' : 'right'" align="end" :side-offset="4">
          <UiDropdownMenuLabel class="p-0 font-normal">
            <div class="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
              <AppUserAvatar :name="displayName" :src="user?.pic_user" shape="square" class="size-8" />
              <div class="grid min-w-0 flex-1 text-left text-sm leading-tight">
                <span class="truncate font-medium">{{ displayName }}</span>
                <span class="truncate text-xs">{{ user?.email }}</span>
              </div>
            </div>
          </UiDropdownMenuLabel>
          <UiDropdownMenuSeparator />
          <UiDropdownMenuGroup>
            <UiDropdownMenuItem as-child>
              <NuxtLink to="/profile" @click="setOpenMobile(false)"><BadgeCheckIcon aria-hidden="true" />Mi Perfil</NuxtLink>
            </UiDropdownMenuItem>
            <UiDropdownMenuItem as-child>
              <NuxtLink to="/profile#security" @click="setOpenMobile(false)"><LockKeyholeIcon aria-hidden="true" />Seguridad</NuxtLink>
            </UiDropdownMenuItem>
            <UiDropdownMenuItem v-if="canManageUsers" as-child>
              <NuxtLink to="/users" @click="setOpenMobile(false)"><UsersRoundIcon aria-hidden="true" />Usuarios</NuxtLink>
            </UiDropdownMenuItem>
          </UiDropdownMenuGroup>
          <UiDropdownMenuSeparator />
          <UiDropdownMenuItem :disabled="loggingOut" @select="handleLogout">
            <LoaderCircleIcon v-if="loggingOut" class="animate-spin motion-reduce:animate-none" aria-hidden="true" />
            <LogOutIcon v-else aria-hidden="true" />
            {{ loggingOut ? 'Cerrando sesión...' : 'Cerrar Sesión' }}
          </UiDropdownMenuItem>
        </UiDropdownMenuContent>
      </UiDropdownMenu>
    </UiSidebarMenuItem>
  </UiSidebarMenu>
</template>
