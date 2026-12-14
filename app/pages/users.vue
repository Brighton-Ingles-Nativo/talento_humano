<script setup lang="ts">
definePageMeta({ middleware: ['auth', 'admin'], title: 'Gestión de Usuarios' })
useHead({ title: 'Gestión de Usuarios · Talento Humano' })
const { user } = useAuth()
const permissions = computed(() => Object.entries(user.value?.role?.permissions ?? {}))
const actions = [
  { name: 'Gestionar Usuarios', description: 'Ver, crear, editar y eliminar usuarios del sistema.' },
  { name: 'Gestionar Roles', description: 'Configurar roles y permisos del sistema.' },
  { name: 'Sesiones Activas', description: 'Ver y gestionar sesiones activas de usuarios.' },
]
</script>

<template>
  <div class="space-y-8">
    <header class="space-y-2">
      <h1 class="text-2xl font-semibold tracking-tight">Gestión de Usuarios</h1>
      <p class="max-w-2xl text-sm text-muted-foreground">Acceso de Administrador. Esta sección está reservada para los roles y permisos autorizados.</p>
    </header>
    <UiCard>
      <UiCardHeader>
        <UiCardTitle><h2>Tu información</h2></UiCardTitle>
      </UiCardHeader>
      <UiCardContent>
        <dl class="grid gap-6 sm:grid-cols-2">
          <div class="min-w-0"><dt class="text-sm text-muted-foreground">Nombre</dt><dd class="mt-1 break-words text-sm font-medium">{{ user?.name }}</dd></div>
          <div><dt class="text-sm text-muted-foreground">Rol</dt><dd class="mt-1 text-sm font-medium">{{ user?.role?.name }}</dd></div>
          <div class="sm:col-span-2">
            <dt class="text-sm text-muted-foreground">Permisos</dt>
            <dd class="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <span v-for="[permission, enabled] in permissions" :key="permission">{{ permission }}: {{ enabled ? 'Sí' : 'No' }}</span>
              <span v-if="permissions.length === 0" class="text-muted-foreground">Sin permisos adicionales.</span>
            </dd>
          </div>
        </dl>
      </UiCardContent>
    </UiCard>
    <section class="space-y-4">
      <h2 class="text-lg font-semibold">Acciones de Administrador</h2>
      <div class="overflow-hidden rounded-xl border">
        <UiTable>
          <UiTableHeader><UiTableRow><UiTableHead>Función</UiTableHead><UiTableHead class="text-right">Disponibilidad</UiTableHead></UiTableRow></UiTableHeader>
          <UiTableBody>
            <UiTableRow v-for="action in actions" :key="action.name">
              <UiTableCell class="min-w-48 whitespace-normal py-4">
                <p class="font-medium">{{ action.name }}</p>
                <p class="mt-1 text-sm text-muted-foreground">{{ action.description }}</p>
              </UiTableCell>
              <UiTableCell class="text-right"><UiButton variant="outline" disabled>Próximamente</UiButton></UiTableCell>
            </UiTableRow>
          </UiTableBody>
        </UiTable>
      </div>
      <p class="text-sm text-muted-foreground">Las estadísticas del sistema estarán disponibles cuando se habiliten las funciones administrativas.</p>
    </section>
  </div>
</template>
