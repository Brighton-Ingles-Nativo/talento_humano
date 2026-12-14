<script setup lang="ts">
import { LoaderCircleIcon } from '@lucide/vue'

definePageMeta({ middleware: 'guest', layout: 'auth', title: 'Crear Cuenta' })
useHead({ title: 'Crear Cuenta · Talento Humano' })
const { register } = useAuth()
const router = useRouter()
const form = reactive({ name: '', username: '', email: '', password: '' })
const confirmPassword = ref('')
const loading = ref(false)
const error = ref('')
const success = ref('')
let redirectTimer: ReturnType<typeof setTimeout> | undefined

onBeforeUnmount(() => clearTimeout(redirectTimer))

async function handleRegister() {
  if (loading.value || success.value) return
  error.value = ''
  if (form.password !== confirmPassword.value) {
    error.value = 'Las contraseñas no coinciden'
    return
  }
  loading.value = true
  try {
    const response = await register(form)
    if (response.success) {
      success.value = 'Cuenta creada exitosamente. Puedes iniciar sesión ahora.'
      Object.assign(form, { name: '', username: '', email: '', password: '' })
      confirmPassword.value = ''
      redirectTimer = setTimeout(() => { void router.push('/login') }, 2000)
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
      <UiCardTitle><h1 class="text-2xl font-semibold tracking-tight">Crear Cuenta</h1></UiCardTitle>
      <UiCardDescription>Completa los datos para registrarte</UiCardDescription>
    </UiCardHeader>
    <UiCardContent class="px-6 pb-6">
      <form class="space-y-6" :aria-describedby="error ? 'register-error' : undefined" @submit.prevent="handleRegister">
        <UiFieldGroup>
          <UiField>
            <UiFieldLabel for="name">Nombre completo</UiFieldLabel>
            <UiInput id="name" v-model="form.name" name="name" autocomplete="name" maxlength="200" required :disabled="loading || Boolean(success)" />
          </UiField>
          <UiField>
            <UiFieldLabel for="username">Usuario</UiFieldLabel>
            <UiInput id="username" v-model="form.username" name="username" autocomplete="username" autocapitalize="none" maxlength="100" required :disabled="loading || Boolean(success)" />
          </UiField>
          <UiField>
            <UiFieldLabel for="email">Email</UiFieldLabel>
            <UiInput id="email" v-model="form.email" name="email" type="email" autocomplete="email" maxlength="254" required :disabled="loading || Boolean(success)" />
          </UiField>
          <UiField>
            <UiFieldLabel for="password">Contraseña</UiFieldLabel>
            <AppPasswordInput id="password" v-model="form.password" name="password" autocomplete="new-password" minlength="6" required :disabled="loading || Boolean(success)" aria-describedby="password-help" />
            <UiFieldDescription id="password-help">Mínimo 6 caracteres.</UiFieldDescription>
          </UiField>
          <UiField>
            <UiFieldLabel for="confirmPassword">Confirmar contraseña</UiFieldLabel>
            <AppPasswordInput id="confirmPassword" v-model="confirmPassword" name="confirmPassword" autocomplete="new-password" minlength="6" required :disabled="loading || Boolean(success)" />
          </UiField>
        </UiFieldGroup>
        <UiFieldError v-if="error" id="register-error">{{ error }}</UiFieldError>
        <p v-if="success" role="status" class="text-sm">{{ success }}</p>
        <UiButton type="submit" class="w-full" :disabled="loading || Boolean(success)" :aria-busy="loading">
          <LoaderCircleIcon v-if="loading" class="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          {{ loading ? 'Registrando...' : 'Crear Cuenta' }}
        </UiButton>
      </form>
    </UiCardContent>
    <UiCardFooter class="justify-center border-t px-6 py-3">
      <p class="text-center text-sm text-muted-foreground">
        ¿Ya tienes cuenta?
        <NuxtLink to="/login" class="inline-flex min-h-11 items-center font-medium text-foreground underline underline-offset-4">Inicia sesión aquí</NuxtLink>
      </p>
    </UiCardFooter>
  </UiCard>
</template>
