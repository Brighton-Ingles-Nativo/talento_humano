<script setup lang="ts">
import type { Company } from '#shared/types/company'
import { toast } from 'vue-sonner'

const props = defineProps<{ company: Company }>()
const emit = defineEmits<{ updated: [company: Company] }>()
const file = shallowRef<File | null>(null)
const preview = ref<string | null>(null)
const inputKey = ref(0)
const { busy, message, save } = useOrganizationRequest()

function clear(resetInput = true) {
  if (preview.value) URL.revokeObjectURL(preview.value)
  preview.value = null
  file.value = null
  if (resetInput) inputKey.value++
}

function select(event: Event) {
  const selected = (event.target as HTMLInputElement).files?.[0]
  clear(false)
  message.value = ''
  if (!selected) return
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type)) { clear(); message.value = 'Utiliza una imagen JPG, PNG o WebP.'; return }
  if (selected.size > 2 * 1024 * 1024) { clear(); message.value = 'El logo no debe superar 2 MB.'; return }
  file.value = selected
  preview.value = URL.createObjectURL(selected)
}

async function upload() {
  if (!file.value) return
  const body = new FormData()
  body.append('file', file.value)
  const company = await save<Company>(`/api/core/companies/${props.company.id}/logo`, 'POST', body)
  if (company) { clear(); emit('updated', company); toast.success('Logo actualizado.') }
}

async function remove() {
  const company = await save<Company>(`/api/core/companies/${props.company.id}/logo`, 'DELETE')
  if (company) { clear(); emit('updated', company); toast.success('Logo eliminado.') }
}

onBeforeUnmount(() => clear())
</script>

<template>
  <section class="max-w-3xl space-y-4 border-t pt-6" aria-labelledby="company-logo-heading">
    <h2 id="company-logo-heading" class="text-base font-semibold">Logo de la empresa</h2>
    <div class="flex flex-col gap-5 sm:flex-row sm:items-start">
      <OrganizationCompanyAvatar :name="company.tradeName || company.legalName" :logo-url="preview || company.logoUrl" class="size-20 [&_svg]:size-8" />
      <div class="min-w-0 flex-1 space-y-3">
        <UiLabel for="company-logo-file">Seleccionar imagen</UiLabel>
        <UiInput id="company-logo-file" :key="inputKey" type="file" accept="image/jpeg,image/png,image/webp" :disabled="busy" aria-describedby="company-logo-help" @change="select" />
        <p id="company-logo-help" class="text-sm text-muted-foreground">JPG, PNG o WebP, hasta 2 MB. El logo es opcional.</p>
        <div class="flex flex-wrap gap-2">
          <template v-if="file">
            <UiButton :disabled="busy" @click="upload">{{ busy ? 'Guardando…' : 'Guardar logo' }}</UiButton>
            <UiButton variant="outline" :disabled="busy" @click="clear()">Cancelar</UiButton>
          </template>
          <UiButton v-else-if="company.logoUrl" variant="outline" :disabled="busy" @click="remove">{{ busy ? 'Quitando…' : 'Quitar logo' }}</UiButton>
        </div>
        <p v-if="message" role="alert" class="text-sm text-destructive">{{ message }}</p>
      </div>
    </div>
  </section>
</template>
