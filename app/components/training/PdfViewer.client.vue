<script setup lang="ts">
import { ChevronLeftIcon, ChevronRightIcon, MinusIcon, PlusIcon, LoaderCircleIcon } from '@lucide/vue'
import { useElementSize } from '@vueuse/core'
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

const props = defineProps<{ src: string }>()
const frame = ref<HTMLElement>()
const surface = ref<HTMLElement>()
const { width, height } = useElementSize(frame)
const pdf = shallowRef<PDFDocumentProxy>()
const page = ref(1)
const fitWidth = ref(false)
const zoom = ref(1)
const loading = ref(true)
const failed = ref(false)
let task: PDFDocumentLoadingTask | undefined
let disposed = false

onMounted(async () => {
  try {
    const reader = await import('pdfjs-dist')
    if (disposed) return
    reader.GlobalWorkerOptions.workerSrc = workerUrl
    task = reader.getDocument({ url: props.src })
    task.onPassword = () => {
      failed.value = true
      loading.value = false
    }
    pdf.value = await task.promise
  }
  catch {
    failed.value = true
    loading.value = false
  }
})
onBeforeUnmount(() => {
  disposed = true
  void task?.destroy()
})

watch([pdf, page, width, height, fitWidth, zoom], ([doc, number, w, h, wide, factor], _, cleanup) => {
  if (!doc || !surface.value || w <= 0 || h <= 0) return
  let cancelled = false
  let render: RenderTask | undefined
  loading.value = true
  failed.value = false
  const timer = setTimeout(async () => {
    try {
      const sheet = await doc.getPage(number)
      if (cancelled) return
      const base = sheet.getViewport({ scale: 1 })
      const horizontal = Math.max(1, w - 24) / base.width
      const vertical = Math.max(1, h - 24) / base.height
      const scale = (wide ? horizontal : Math.min(horizontal, vertical)) * factor
      const viewport = sheet.getViewport({ scale })
      const density = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(12000000 / (viewport.width * viewport.height)))
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width * density)
      canvas.height = Math.ceil(viewport.height * density)
      canvas.style.width = viewport.width + 'px'
      canvas.style.height = viewport.height + 'px'
      canvas.className = 'shrink-0 shadow-md'
      canvas.setAttribute('aria-label', 'Página ' + number)
      render = sheet.render({ canvas, viewport, transform: [density, 0, 0, density, 0, 0] })
      await render.promise
      if (cancelled) return
      surface.value?.replaceChildren(canvas)
      frame.value?.scrollTo(0, 0)
    }
    catch {
      if (!cancelled) failed.value = true
    }
    finally {
      if (!cancelled) loading.value = false
    }
  }, 60)
  cleanup(() => {
    cancelled = true
    clearTimeout(timer)
    render?.cancel()
  })
}, { flush: 'post' })
</script>

<template>
  <div class="flex min-h-0 min-w-0 flex-col gap-2">
    <div v-if="pdf" class="flex flex-wrap items-center justify-center gap-1 text-xs tabular-nums">
      <UiButton variant="ghost" size="icon-sm" aria-label="Página anterior" :disabled="page === 1" @click="page--"><ChevronLeftIcon /></UiButton>
      <span aria-live="polite">{{ page }} / {{ pdf.numPages }}</span>
      <UiButton variant="ghost" size="icon-sm" aria-label="Página siguiente" :disabled="page === pdf.numPages" @click="page++"><ChevronRightIcon /></UiButton>
      <UiButton variant="outline" size="sm" @click="fitWidth = !fitWidth; zoom = 1">{{ fitWidth ? 'Página completa' : 'Ajustar al ancho' }}</UiButton>
      <UiButton variant="ghost" size="icon-sm" aria-label="Reducir" :disabled="zoom <= 0.5" @click="zoom -= 0.25"><MinusIcon /></UiButton>
      <UiButton variant="ghost" size="sm" aria-label="Restablecer zoom" @click="zoom = 1">{{ Math.round(zoom * 100) }}%</UiButton>
      <UiButton variant="ghost" size="icon-sm" aria-label="Ampliar" :disabled="zoom >= 4" @click="zoom += 0.25"><PlusIcon /></UiButton>
    </div>
    <div class="relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-lg bg-muted">
      <div ref="frame" class="absolute inset-0 overflow-auto overscroll-contain" tabindex="0" aria-label="Documento PDF" @keydown.left.prevent="page = Math.max(1, page - 1)" @keydown.right.prevent="page = Math.min(pdf?.numPages ?? 1, page + 1)">
        <div ref="surface" class="flex min-h-full w-max min-w-full items-center justify-center p-3" />
      </div>
      <div v-if="loading" role="status" class="absolute inset-0 flex items-center justify-center gap-2 bg-muted/80"><LoaderCircleIcon class="size-4 animate-spin" /> Cargando página…</div>
      <div v-else-if="failed" role="alert" class="absolute inset-0 grid place-content-center bg-muted p-4 text-center">No se pudo mostrar la página. Descarga el PDF para abrirlo en tu dispositivo.</div>
    </div>
  </div>
</template>
