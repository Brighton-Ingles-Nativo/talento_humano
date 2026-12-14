<script setup lang="ts">
import { EyeIcon, EyeOffIcon } from '@lucide/vue'

defineOptions({ inheritAttrs: false })
defineProps<{ id: string }>()
const model = defineModel<string>({ required: true })
const visible = ref(false)
</script>

<template>
  <UiInputGroup class="h-11">
    <UiInputGroupInput
      v-bind="$attrs"
      :id="id"
      v-model="model"
      :type="visible ? 'text' : 'password'"
    />
    <UiInputGroupAddon align="inline-end">
      <UiInputGroupButton
        class="mr-1 cursor-pointer"
        type="button"
        variant="ghost"
        size="icon-xs"
        :aria-label="visible ? 'Ocultar contraseña' : 'Mostrar contraseña'"
        :aria-controls="id"
        :aria-pressed="visible"
        @click="visible = !visible"
      >
        <EyeOffIcon v-if="visible" aria-hidden="true" />
        <EyeIcon v-else aria-hidden="true" />
      </UiInputGroupButton>
    </UiInputGroupAddon>
  </UiInputGroup>
</template>
