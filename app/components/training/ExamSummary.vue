<script setup lang="ts">
import type { examSummary } from '#shared/utils/exams'
defineProps<{ stats: ReturnType<typeof examSummary>, enabled: boolean }>()
</script>

<template>
  <div class="space-y-2 text-sm">
    <div v-if="stats.total" class="rounded-lg bg-muted/50 p-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <strong>{{ stats.delivered }} de {{ stats.total }} inscritos entregaron</strong>
        <span class="tabular-nums">{{ Math.round(100 * stats.delivered / stats.total) }}%</span>
      </div>
      <div class="my-2 h-1.5 overflow-hidden rounded-full bg-muted">
        <div class="h-full bg-primary" :style="{ width: (100 * stats.delivered / stats.total) + '%' }" />
      </div>
      <div class="flex flex-wrap gap-x-5 gap-y-1 text-muted-foreground">
        <span>Sin iniciar · {{ stats.untouched }}</span>
        <span>En curso · {{ stats.ongoing }}</span>
        <span v-if="stats.expired">Vencidos sin entrega · {{ stats.expired }}</span>
        <span>Aprobados · {{ stats.passed }}</span>
        <span>Desaprobados · {{ stats.failed }}</span>
      </div>
    </div>
    <p v-else class="text-muted-foreground">Sin usuarios inscritos en el curso.</p>
    <div class="flex flex-wrap items-center gap-2">
      <UiBadge v-if="stats.pending" variant="secondary">Por calificar · {{ stats.pending }}</UiBadge>
      <span v-if="stats.attempts" class="text-muted-foreground">Edición bloqueada desde el primer intento.</span>
      <span v-else-if="enabled" class="text-muted-foreground">Para editar, desactiva la evaluación antes del primer intento.</span>
    </div>
  </div>
</template>
