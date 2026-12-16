<script setup lang="ts">
import { stages, type Stage } from '#shared/utils/openings'

defineProps<{ status: Stage }>()
const colors = {
  PENDIENTE: 'bg-amber-500/10 text-amber-800 dark:text-amber-300',
  APROBADA: 'bg-blue-500/10 text-blue-700 dark:text-blue-300',
  PUBLICADA: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  CERRADA: 'bg-muted text-muted-foreground',
}
</script>

<template>
  <UiBadge variant="secondary" :class="colors[status]">
    <span class="size-1.5 rounded-full bg-current" />{{ stages[status] }}
  </UiBadge>
</template>
