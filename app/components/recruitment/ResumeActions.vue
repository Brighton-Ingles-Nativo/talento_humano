<script setup lang="ts">
import { DownloadIcon, EyeIcon, LoaderCircleIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'

const props = defineProps<{ companyId: string, applicationId: string, name: string, position?: string }>()
const { token } = useAuth()
const headers = { authorization: `Bearer ${token.value}` }
const endpoint = `/api/rrhh/seleccion/applications/${props.companyId}`
function fetchResume(id: string, signal?: AbortSignal) {
  return $fetch<Blob>(`${endpoint}/${id}/resume`, { headers, responseType: 'blob', signal })
}

const previewOpen = ref(false)
const previewUrl = ref('')
const previewFailed = ref(false)
watch(previewOpen, async (open, _, onCleanup) => {
  if (!open) return
  previewFailed.value = false
  const controller = new AbortController()
  onCleanup(() => {
    controller.abort()
    if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = ''
  })
  try {
    const blob = await fetchResume(props.applicationId, controller.signal)
    if (!controller.signal.aborted) previewUrl.value = URL.createObjectURL(blob)
  }
  catch {
    if (!controller.signal.aborted) previewFailed.value = true
  }
})

async function download() {
  const id = props.applicationId
  try {
    const blob = await fetchResume(id)
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'CV-' + id.slice(0, 8) + '.pdf'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }
  catch {
    toast.error('No se pudo descargar el CV.')
  }
}
</script>

<template>
  <div class="flex flex-wrap gap-2">
    <UiDialog v-model:open="previewOpen">
      <UiDialogTrigger as-child>
        <UiButton variant="outline" size="sm"><EyeIcon /> Ver CV</UiButton>
      </UiDialogTrigger>
      <UiDialogContent class="h-[90dvh] grid-rows-[auto_minmax(0,1fr)] gap-3 sm:max-w-5xl">
        <UiDialogHeader class="pr-8">
          <UiDialogTitle class="wrap-anywhere">CV de {{ name }}</UiDialogTitle>
          <UiDialogDescription>{{ position }}</UiDialogDescription>
        </UiDialogHeader>
        <div v-if="previewFailed" class="grid place-content-center justify-items-center gap-3" role="alert">
          <p>No se pudo mostrar el CV.</p>
          <UiButton variant="outline" @click="download"><DownloadIcon /> Descargar CV</UiButton>
        </div>
        <iframe v-else-if="previewUrl" :src="previewUrl + '#view=FitH'" :title="'CV de ' + name" class="h-full w-full rounded-md border" />
        <div v-else class="flex items-center justify-center gap-2" role="status">
          <LoaderCircleIcon class="size-4 animate-spin" /> Cargando CV…
        </div>
      </UiDialogContent>
    </UiDialog>
    <UiButton variant="outline" size="sm" @click="download"><DownloadIcon /> Descargar CV</UiButton>
  </div>
</template>
