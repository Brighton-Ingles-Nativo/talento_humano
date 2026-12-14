<script setup lang="ts">
import { ArrowRightIcon, LoaderCircleIcon } from '@lucide/vue'

definePageMeta({ layout: 'auth' })
const { user, isLoggedIn, logout } = useAuth()
const loading = ref(false)

async function handleLogout() {
  if (loading.value) return
  loading.value = true
  try {
    await logout()
  }
  finally {
    loading.value = false
  }
}
</script>

<template>
  <UiCard>
    <UiCardHeader class="space-y-2 px-6 pt-6">
      <UiCardTitle>
        <h1 class="text-2xl font-semibold tracking-tight">Sistema de Autenticación</h1>
      </UiCardTitle>
      <UiCardDescription>
        {{ isLoggedIn ? 'Tu cuenta está lista para acceder al sistema.' : 'Ingresa a tu cuenta o crea una nueva para continuar.' }}
      </UiCardDescription>
    </UiCardHeader>
    <UiCardContent class="space-y-6 px-6 pb-6">
      <p v-if="isLoggedIn" class="text-sm">
        ¡Hola <span class="font-medium">{{ user?.name }}</span>!
      </p>
      <div v-if="isLoggedIn" class="grid gap-3">
        <UiButton as-child>
          <NuxtLink to="/dashboard">Ir al Dashboard <ArrowRightIcon aria-hidden="true" /></NuxtLink>
        </UiButton>
        <UiButton variant="outline" :disabled="loading" @click="handleLogout">
          <LoaderCircleIcon v-if="loading" class="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          {{ loading ? 'Cerrando sesión...' : 'Cerrar Sesión' }}
        </UiButton>
      </div>
      <div v-else class="grid gap-3">
        <UiButton as-child>
          <NuxtLink to="/login">Iniciar Sesión <ArrowRightIcon aria-hidden="true" /></NuxtLink>
        </UiButton>
        <UiButton as-child variant="outline">
          <NuxtLink to="/register">Crear Cuenta</NuxtLink>
        </UiButton>
      </div>
    </UiCardContent>
  </UiCard>
</template>
