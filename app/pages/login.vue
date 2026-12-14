<script setup lang="ts">
import { LoaderCircleIcon } from '@lucide/vue'

definePageMeta({ middleware: 'guest', layout: 'auth', title: 'Iniciar Sesión' })
useHead({ title: 'Iniciar Sesión · Talento Humano' })
const { login } = useAuth()
const router = useRouter()
const form = reactive({ username: '', password: '', rememberMe: false })
const loading = ref(false)
const error = ref('')

async function handleLogin() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    const response = await login(form)
    if (response.success) {
      await nextTick()
      await router.push('/dashboard')
    }
    else error.value = response.message
  }
  catch {
    error.value = 'Error de conexión'
  }
  finally {
    loading.value = false
  }
}
</script>

<template>
  <UiCard>
    <UiCardHeader class="space-y-2 px-6 pt-6">
      <UiCardTitle><h1 class="text-2xl font-semibold tracking-tight">Iniciar Sesión</h1></UiCardTitle>
      <UiCardDescription>Ingresa tus credenciales para acceder</UiCardDescription>
    </UiCardHeader>
    <UiCardContent class="px-6 pb-6">
      <form class="space-y-6" :aria-describedby="error ? 'login-error' : undefined" @submit.prevent="handleLogin">
        <UiFieldGroup>
          <UiField>
            <UiFieldLabel for="username">Usuario o Email</UiFieldLabel>
            <UiInput id="username" v-model="form.username" name="username" autocomplete="username" autocapitalize="none" required :disabled="loading" />
          </UiField>
          <UiField>
            <UiFieldLabel for="password">Contraseña</UiFieldLabel>
            <AppPasswordInput id="password" v-model="form.password" name="password" autocomplete="current-password" required :disabled="loading" />
          </UiField>
          <UiField orientation="horizontal">
            <UiCheckbox id="remember-me" :model-value="form.rememberMe" :disabled="loading" @update:model-value="form.rememberMe = $event === true" />
            <UiFieldLabel for="remember-me" class="font-normal">Recordarme (30 días)</UiFieldLabel>
          </UiField>
        </UiFieldGroup>
        <UiFieldError v-if="error" id="login-error">{{ error }}</UiFieldError>
        <UiButton type="submit" class="w-full" :disabled="loading" :aria-busy="loading">
          <LoaderCircleIcon v-if="loading" class="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          {{ loading ? 'Iniciando sesión...' : 'Iniciar Sesión' }}
        </UiButton>
      </form>
    </UiCardContent>
    <UiCardFooter class="justify-center border-t px-6 py-3">
      <p class="text-center text-sm text-muted-foreground">
        ¿No tienes cuenta?
        <NuxtLink to="/register" class="inline-flex min-h-11 items-center font-medium text-foreground underline underline-offset-4">Regístrate aquí</NuxtLink>
      </p>
    </UiCardFooter>
  </UiCard>
</template>
