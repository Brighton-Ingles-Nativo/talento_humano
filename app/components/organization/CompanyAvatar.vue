<script setup lang="ts">
import { Building2Icon } from '@lucide/vue'
defineProps<{ name: string, logoUrl?: string | null }>()
</script>

<template>
  <UiAvatar class="size-10 shrink-0 rounded-lg after:rounded-lg">
    <UiAvatarImage v-if="logoUrl" :src="logoUrl" :alt="`Logo de ${name}`" class="rounded-lg object-contain p-1" />
    <UiAvatarFallback class="rounded-lg"><Building2Icon class="size-5" aria-hidden="true" /></UiAvatarFallback>
  </UiAvatar>
</template>
