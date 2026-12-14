<script setup lang="ts">
import { ArrowRightIcon } from '@lucide/vue'

definePageMeta({ middleware: 'auth', title: 'Dashboard' })
useHead({ title: 'Dashboard · Talento Humano' })
const { user, hasRole, hasPermission } = useAuth()
const permissions = computed(() => Object.entries(user.value?.role?.permissions ?? {}))
const canManageUsers = computed(() => hasRole('admin') || hasPermission('admin'))
</script>

<template>
  <div class="space-y-8">
    <header class="space-y-2">
      <h1 class="text-2xl font-semibold tracking-tight">Dashboard</h1>
      <p class="text-sm text-muted-foreground">Hola, {{ user?.name }}. Bienvenido al Sistema.</p>
    </header>
    <div class="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
      <UiCard>
        <UiCardHeader>
          <UiCardTitle><h2>Información del Usuario</h2></UiCardTitle>
          <UiCardDescription>Los datos actuales de tu cuenta.</UiCardDescription>
        </UiCardHeader>
        <UiCardContent>
          <dl class="grid gap-x-6 gap-y-5 sm:grid-cols-2">
            <div class="min-w-0"><dt class="text-sm text-muted-foreground">Nombre</dt><dd class="mt-1 break-words text-sm font-medium">{{ user?.name }}</dd></div>
            <div class="min-w-0"><dt class="text-sm text-muted-foreground">Usuario</dt><dd class="mt-1 break-all text-sm font-medium">{{ user?.username }}</dd></div>
            <div class="min-w-0 sm:col-span-2"><dt class="text-sm text-muted-foreground">Email</dt><dd class="mt-1 break-all text-sm font-medium">{{ user?.email }}</dd></div>
            <div><dt class="text-sm text-muted-foreground">Rol</dt><dd class="mt-1 text-sm font-medium">{{ user?.role?.name || 'Sin rol' }}</dd></div>
            <div><dt class="text-sm text-muted-foreground">Estado</dt><dd class="mt-1 text-sm font-medium">{{ user?.active ? 'Activo' : 'Inactivo' }}</dd></div>
            <div><dt class="text-sm text-muted-foreground">Email verificado</dt><dd class="mt-1 text-sm font-medium">{{ user?.email_verified ? 'Verificado' : 'Pendiente' }}</dd></div>
          </dl>
        </UiCardContent>
        <UiCardFooter class="border-t pt-4">
          <UiButton as-child variant="outline">
            <NuxtLink to="/profile">Mi Perfil <ArrowRightIcon aria-hidden="true" /></NuxtLink>
          </UiButton>
        </UiCardFooter>
      </UiCard>
      <UiCard class="self-start">
        <UiCardHeader>
          <UiCardTitle><h2>Permisos del Usuario</h2></UiCardTitle>
          <UiCardDescription>Accesos asignados a tu rol.</UiCardDescription>
        </UiCardHeader>
        <UiCardContent>
          <UiTable>
            <UiTableHeader><UiTableRow><UiTableHead>Permiso</UiTableHead><UiTableHead class="text-right">Acceso</UiTableHead></UiTableRow></UiTableHeader>
            <UiTableBody>
              <UiTableRow v-for="[permission, enabled] in permissions" :key="permission">
                <UiTableCell class="font-medium">{{ permission }}</UiTableCell>
                <UiTableCell class="text-right">{{ enabled ? 'Sí' : 'No' }}</UiTableCell>
              </UiTableRow>
              <UiTableRow v-if="permissions.length === 0">
                <UiTableCell :colspan="2" class="whitespace-normal py-6 text-center text-muted-foreground">Tu rol no tiene permisos adicionales asignados.</UiTableCell>
              </UiTableRow>
            </UiTableBody>
          </UiTable>
        </UiCardContent>
      </UiCard>
    </div>
    <section v-if="canManageUsers" class="space-y-4 border-t pt-6">
      <div class="space-y-1">
        <h2 class="text-lg font-semibold">Panel de Administración</h2>
        <p class="text-sm text-muted-foreground">Tienes permisos de administrador. Aquí puedes gestionar el sistema.</p>
      </div>
      <UiButton as-child><NuxtLink to="/users">Gestionar Usuarios <ArrowRightIcon aria-hidden="true" /></NuxtLink></UiButton>
    </section>
  </div>
</template>
