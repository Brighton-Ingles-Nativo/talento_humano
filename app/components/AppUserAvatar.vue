<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from 'cn'

const props = defineProps<{
  name?: string
  src?: string | null
  shape?: 'circle' | 'square'
  class?: HTMLAttributes['class']
}>()

const initials = computed(() => {
  const words = props.name?.trim().split(/\s+/).filter(Boolean) ?? []
  if (!words.length) return 'U'
  const first = Array.from(words[0]!)[0] ?? ''
  const last = words.length > 1 ? Array.from(words.at(-1)!)[0] ?? '' : ''
  return `${first}${last}`.toLocaleUpperCase('es-PE')
})
</script>

<template>
  <UiAvatar :class="cn('size-10', shape === 'square' && 'rounded-lg after:rounded-lg [&_[data-slot=avatar-image]]:rounded-lg [&_[data-slot=avatar-fallback]]:rounded-lg', props.class)" role="img" :aria-label="name || 'Usuario'">
    <UiAvatarImage v-if="src" :src="src" alt="" />
    <UiAvatarFallback aria-hidden="true">{{ initials }}</UiAvatarFallback>
  </UiAvatar>
</template>
