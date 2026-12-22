<script setup lang="ts">
definePageMeta({ layout: 'auth' })
useHead({ title: 'Activar cuenta · Talento Humano' })
const token = ref('')
const password = ref('')
const confirmation = ref('')
const busy = ref(false)
const done = ref(false)
const message = ref('')
onMounted(() => {
  token.value = window.location.hash.slice(1)
  if (!token.value) message.value = 'Abre el enlace completo que te entregó Recursos Humanos.'
})
async function activate() {
  if (busy.value || !token.value) return
  if (password.value !== confirmation.value) {
    message.value = 'Las contraseñas no coinciden.'
    return
  }
  busy.value = true
  try {
    await $fetch('/api/core/auth/activate', { method: 'POST', body: { token: token.value, password: password.value } })
    done.value = true
    await navigateTo('/activar', { replace: true })
  }
  catch (error) {
    message.value = (error as { data?: { message?: string } }).data?.message || 'No se pudo activar la cuenta.'
  }
  finally { busy.value = false }
}
</script>

<template>
  <UiCard>
    <UiCardHeader>
      <UiCardTitle>{{ done ? 'Cuenta activada' : 'Activa tu cuenta' }}</UiCardTitle>
      <UiCardDescription>{{ done ? 'Ingresa con tu correo y tu nueva contraseña.' : 'Crea una contraseña de al menos ocho caracteres.' }}</UiCardDescription>
    </UiCardHeader>
    <UiCardContent>
      <UiButton v-if="done" as-child><NuxtLink to="/login">Iniciar sesión</NuxtLink></UiButton>
      <form v-else class="space-y-4" @submit.prevent="activate">
        <UiField><UiFieldLabel for="pass">Contraseña</UiFieldLabel><AppPasswordInput id="pass" v-model="password" autocomplete="new-password" required minlength="8" /></UiField>
        <UiField><UiFieldLabel for="confirm">Confirmar contraseña</UiFieldLabel><AppPasswordInput id="confirm" v-model="confirmation" autocomplete="new-password" required minlength="8" /></UiField>
        <UiFieldError v-if="message">{{ message }}</UiFieldError>
        <UiButton type="submit" :disabled="busy || !token">Activar cuenta</UiButton>
      </form>
    </UiCardContent>
  </UiCard>
</template>
