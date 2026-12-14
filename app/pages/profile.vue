<script setup lang="ts">
import type { UpdateProfileRequest } from '#shared/types/auth'
import { LoaderCircleIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'

definePageMeta({ middleware: 'auth', title: 'Mi Perfil' })
useHead({ title: 'Mi Perfil · Talento Humano' })
const { user, updateProfile, changePassword } = useAuth()
const profileForm = reactive({ name: '', username: '', email: '' })
const passwordForm = reactive({ currentPassword: '', newPassword: '', confirmPassword: '' })
const profileLoading = ref(false)
const profileError = ref('')
const passwordLoading = ref(false)
const passwordError = ref('')
const photoLoading = ref(false)

function initializeProfileForm() {
  profileForm.name = user.value?.name ?? ''
  profileForm.username = user.value?.username ?? ''
  profileForm.email = user.value?.email ?? ''
}

watch([
  () => user.value?.id,
  () => user.value?.name,
  () => user.value?.username,
  () => user.value?.email,
], initializeProfileForm, { immediate: true })

const memberSince = computed(() => {
  if (!user.value?.created_at) return 'No disponible'
  const date = new Date(user.value.created_at)
  if (Number.isNaN(date.getTime())) return 'No disponible'
  return new Intl.DateTimeFormat('es-PE', { dateStyle: 'long', timeZone: 'America/Lima' }).format(date)
})

function resetProfileForm() {
  initializeProfileForm()
  profileError.value = ''
}

function resetPasswordForm() {
  Object.assign(passwordForm, { currentPassword: '', newPassword: '', confirmPassword: '' })
  passwordError.value = ''
}

async function handleUpdateProfile() {
  if (profileLoading.value || photoLoading.value) return
  profileError.value = ''
  const updates: UpdateProfileRequest = {}
  if (profileForm.name !== user.value?.name) updates.name = profileForm.name
  if (profileForm.username !== user.value?.username) updates.username = profileForm.username
  if (profileForm.email !== user.value?.email) updates.email = profileForm.email
  if (Object.keys(updates).length === 0) {
    profileError.value = 'No hay cambios para actualizar'
    return
  }
  profileLoading.value = true
  try {
    const response = await updateProfile(updates)
    if (response.success) {
      initializeProfileForm()
      toast.success('Perfil actualizado exitosamente')
    }
    else profileError.value = response.message
  }
  catch {
    profileError.value = 'Error de conexión'
  }
  finally {
    profileLoading.value = false
  }
}

async function handleChangePassword() {
  if (passwordLoading.value || photoLoading.value) return
  passwordError.value = ''
  if (passwordForm.newPassword !== passwordForm.confirmPassword) {
    passwordError.value = 'Las nuevas contraseñas no coinciden'
    return
  }
  passwordLoading.value = true
  try {
    const response = await changePassword(passwordForm)
    if (response.success) {
      resetPasswordForm()
      toast.success('Contraseña actualizada exitosamente')
    }
    else passwordError.value = response.message
  }
  catch {
    passwordError.value = 'Error de conexión'
  }
  finally {
    passwordLoading.value = false
  }
}
</script>

<template>
  <div class="space-y-8">
    <header class="space-y-2">
      <h1 class="text-2xl font-semibold tracking-tight">Mi Perfil</h1>
      <p class="text-sm text-muted-foreground">Actualiza tu información personal y tu contraseña.</p>
    </header>
    <AppProfilePhoto v-model:busy="photoLoading" :disabled="profileLoading || passwordLoading" />
    <div class="grid items-start gap-6 xl:grid-cols-2">
      <UiCard>
        <UiCardHeader>
          <UiCardTitle><h2>Actualizar Información Personal</h2></UiCardTitle>
          <UiCardDescription>Estos datos identifican tu cuenta.</UiCardDescription>
        </UiCardHeader>
        <UiCardContent>
          <form class="space-y-6" :aria-describedby="profileError ? 'profile-error' : undefined" @submit.prevent="handleUpdateProfile">
            <fieldset class="space-y-6" :disabled="photoLoading">
              <UiFieldGroup>
                <UiField>
                  <UiFieldLabel for="name">Nombre completo</UiFieldLabel>
                  <UiInput id="name" v-model="profileForm.name" name="name" autocomplete="name" maxlength="200" required :disabled="profileLoading" />
                </UiField>
                <UiField>
                  <UiFieldLabel for="username">Usuario</UiFieldLabel>
                  <UiInput id="username" v-model="profileForm.username" name="username" autocomplete="username" autocapitalize="none" maxlength="100" required :disabled="profileLoading" />
                </UiField>
                <UiField>
                  <UiFieldLabel for="email">Email</UiFieldLabel>
                  <UiInput id="email" v-model="profileForm.email" name="email" type="email" autocomplete="email" maxlength="254" required :disabled="profileLoading" />
                </UiField>
              </UiFieldGroup>
              <UiFieldError v-if="profileError" id="profile-error">{{ profileError }}</UiFieldError>
              <div class="flex flex-wrap justify-end gap-3">
                <UiButton type="button" variant="outline" :disabled="profileLoading" @click="resetProfileForm">Cancelar</UiButton>
                <UiButton type="submit" :disabled="profileLoading" :aria-busy="profileLoading">
                  <LoaderCircleIcon v-if="profileLoading" class="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  {{ profileLoading ? 'Actualizando...' : 'Actualizar Perfil' }}
                </UiButton>
              </div>
            </fieldset>
          </form>
        </UiCardContent>
      </UiCard>
      <UiCard id="security" class="scroll-mt-4">
        <UiCardHeader>
          <UiCardTitle><h2>Cambiar Contraseña</h2></UiCardTitle>
          <UiCardDescription>Confirma tu contraseña actual para establecer una nueva.</UiCardDescription>
        </UiCardHeader>
        <UiCardContent>
          <form class="space-y-6" :aria-describedby="passwordError ? 'password-error' : undefined" @submit.prevent="handleChangePassword">
            <fieldset class="space-y-6" :disabled="photoLoading">
              <UiFieldGroup>
                <UiField>
                  <UiFieldLabel for="currentPassword">Contraseña actual</UiFieldLabel>
                  <AppPasswordInput id="currentPassword" v-model="passwordForm.currentPassword" name="currentPassword" autocomplete="current-password" required :disabled="passwordLoading" />
                </UiField>
                <UiField>
                  <UiFieldLabel for="newPassword">Nueva contraseña</UiFieldLabel>
                  <AppPasswordInput id="newPassword" v-model="passwordForm.newPassword" name="newPassword" autocomplete="new-password" minlength="6" required :disabled="passwordLoading" aria-describedby="new-password-help" />
                  <UiFieldDescription id="new-password-help">Mínimo 6 caracteres.</UiFieldDescription>
                </UiField>
                <UiField>
                  <UiFieldLabel for="confirmPassword">Confirmar nueva contraseña</UiFieldLabel>
                  <AppPasswordInput id="confirmPassword" v-model="passwordForm.confirmPassword" name="confirmPassword" autocomplete="new-password" minlength="6" required :disabled="passwordLoading" />
                </UiField>
              </UiFieldGroup>
              <UiFieldError v-if="passwordError" id="password-error">{{ passwordError }}</UiFieldError>
              <div class="flex flex-wrap justify-end gap-3">
                <UiButton type="button" variant="outline" :disabled="passwordLoading" @click="resetPasswordForm">Cancelar</UiButton>
                <UiButton type="submit" :disabled="passwordLoading" :aria-busy="passwordLoading">
                  <LoaderCircleIcon v-if="passwordLoading" class="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  {{ passwordLoading ? 'Cambiando...' : 'Cambiar Contraseña' }}
                </UiButton>
              </div>
            </fieldset>
          </form>
        </UiCardContent>
      </UiCard>
    </div>
    <section class="space-y-5 border-t pt-6">
      <h2 class="text-lg font-semibold">Información Actual</h2>
      <dl class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <div class="min-w-0"><dt class="text-sm text-muted-foreground">Nombre</dt><dd class="mt-1 break-words text-sm font-medium">{{ user?.name }}</dd></div>
        <div class="min-w-0"><dt class="text-sm text-muted-foreground">Usuario</dt><dd class="mt-1 break-all text-sm font-medium">{{ user?.username }}</dd></div>
        <div class="min-w-0"><dt class="text-sm text-muted-foreground">Email</dt><dd class="mt-1 break-all text-sm font-medium">{{ user?.email }}</dd></div>
        <div><dt class="text-sm text-muted-foreground">Rol</dt><dd class="mt-1 text-sm font-medium">{{ user?.role?.name || 'Sin rol' }}</dd></div>
        <div><dt class="text-sm text-muted-foreground">Estado</dt><dd class="mt-1 text-sm font-medium">{{ user?.active ? 'Activo' : 'Inactivo' }}</dd></div>
        <div><dt class="text-sm text-muted-foreground">Miembro desde</dt><dd class="mt-1 text-sm font-medium">{{ memberSince }}</dd></div>
      </dl>
    </section>
  </div>
</template>
