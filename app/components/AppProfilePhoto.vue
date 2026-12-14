<script setup lang="ts">
import { isProfilePhotoMimeType, PROFILE_PHOTO_MAX_BYTES, PROFILE_PHOTO_MIME_TYPES } from '#shared/constants/profile-photo'
import { LoaderCircleIcon, Trash2Icon, UploadIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'

const props = defineProps<{ disabled?: boolean }>()
const busy = defineModel<boolean>('busy', { default: false })
const { user, updateProfilePhoto } = useAuth()
const selectedFile = shallowRef<File | null>(null)
const preview = ref<string | null>(null)
const error = ref('')
const inputVersion = ref(0)
const saving = ref(false)
const removing = ref(false)

function clearSelection(resetInput = true) {
  if (preview.value) URL.revokeObjectURL(preview.value)
  preview.value = null
  selectedFile.value = null
  if (resetInput) inputVersion.value++
}

function cancelSelection() {
  clearSelection()
  error.value = ''
}

function selectPhoto(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  clearSelection(false)
  error.value = ''
  if (!isProfilePhotoMimeType(file.type)) {
    inputVersion.value++
    error.value = 'Utiliza una imagen JPG, PNG o WebP'
    return
  }
  if (file.size === 0 || file.size > PROFILE_PHOTO_MAX_BYTES) {
    inputVersion.value++
    error.value = 'Selecciona una foto de hasta 2 MB'
    return
  }
  selectedFile.value = file
  preview.value = URL.createObjectURL(file)
}

async function savePhoto(remove = false) {
  if (busy.value || props.disabled || (!remove && !selectedFile.value)) return
  error.value = ''
  busy.value = true
  saving.value = !remove
  removing.value = remove
  try {
    const response = await updateProfilePhoto(remove ? null : selectedFile.value)
    if (response.success) {
      clearSelection()
      toast.success(response.message)
    }
    else error.value = response.message
  }
  finally {
    busy.value = false
    saving.value = false
    removing.value = false
  }
}

onBeforeUnmount(() => {
  if (preview.value) URL.revokeObjectURL(preview.value)
})
</script>

<template>
  <section class="flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-start sm:gap-6" aria-labelledby="profile-photo-title" :aria-busy="busy">
    <AppUserAvatar :name="user?.name || user?.username" :src="preview || user?.pic_user" class="size-20" />
    <div class="min-w-0 flex-1 space-y-4">
      <div class="space-y-1">
        <h2 id="profile-photo-title" class="font-semibold">Foto de perfil</h2>
        <p id="profile-photo-help" class="text-sm text-muted-foreground">JPG, PNG o WebP. Hasta 2 MB.</p>
      </div>
      <form class="space-y-3" :aria-describedby="error ? 'profile-photo-error' : 'profile-photo-help'" @submit.prevent="savePhoto()">
        <UiField class="max-w-sm">
          <UiFieldLabel for="profile-photo-file">Seleccionar foto</UiFieldLabel>
          <UiInput id="profile-photo-file" :key="inputVersion" name="file" type="file" :accept="PROFILE_PHOTO_MIME_TYPES.join(',')" :disabled="busy || disabled" aria-describedby="profile-photo-help" :aria-invalid="!!error" @change="selectPhoto" />
        </UiField>
        <p v-if="selectedFile" class="break-words text-sm text-muted-foreground" role="status">Vista previa de {{ selectedFile.name }}. Guarda la foto para aplicar el cambio.</p>
        <UiFieldError v-if="error" id="profile-photo-error">{{ error }}</UiFieldError>
        <div class="flex flex-wrap gap-3">
          <template v-if="selectedFile">
            <UiButton type="submit" :disabled="busy || disabled">
              <LoaderCircleIcon v-if="saving" class="animate-spin motion-reduce:animate-none" aria-hidden="true" />
              <UploadIcon v-else aria-hidden="true" />
              {{ saving ? 'Guardando...' : 'Guardar foto' }}
            </UiButton>
            <UiButton type="button" variant="outline" :disabled="busy || disabled" @click="cancelSelection">Cancelar</UiButton>
          </template>
          <UiButton v-else-if="user?.pic_user" type="button" variant="outline" :disabled="busy || disabled" @click="savePhoto(true)">
            <LoaderCircleIcon v-if="removing" class="animate-spin motion-reduce:animate-none" aria-hidden="true" />
            <Trash2Icon v-else aria-hidden="true" />
            {{ removing ? 'Eliminando...' : 'Quitar foto' }}
          </UiButton>
        </div>
      </form>
    </div>
  </section>
</template>
