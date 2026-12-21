<script setup lang="ts">
import { Stepper as UiStepper, StepperItem as UiStepperItem, StepperSeparator as UiStepperSeparator, StepperIndicator as UiStepperIndicator, StepperTitle as UiStepperTitle, StepperDescription as UiStepperDescription } from '~/components/ui/stepper'
import { CheckIcon } from '@lucide/vue'
import { stages, type Stage } from '#shared/utils/openings'

const props = defineProps<{ row: { status: Stage, createdAt: string, approvedAt: string | null, publishedAt: string | null, closedAt: string | null } }>()
const steps = computed(() => {
  const dates = { PENDIENTE: props.row.createdAt, APROBADA: props.row.approvedAt, PUBLICADA: props.row.publishedAt, CERRADA: props.row.closedAt }
  return (Object.keys(stages) as Stage[]).map(key => ({ key, date: dates[key] }))
    .filter(step => props.row.status !== 'CERRADA' || step.date)
})
const date = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', timeZone: 'America/Lima' })
</script>

<template>
  <UiStepper :model-value="steps.findIndex(step => step.key === row.status) + 1" class="gap-0" aria-label="Estado de la convocatoria">
    <UiStepperItem v-for="(step, i) in steps" :key="step.key" :step="i + 1" :completed="!!step.date && step.key !== row.status" class="relative flex-1 flex-col gap-1">
      <UiStepperSeparator v-if="i < steps.length - 1" class="absolute top-4 left-[calc(50%+18px)] h-px w-[calc(100%-36px)] bg-border group-data-[state=completed]:bg-emerald-500" />
      <UiStepperIndicator class="border text-xs group-data-[state=completed]:bg-emerald-100 group-data-[state=completed]:text-emerald-800 dark:group-data-[state=completed]:bg-emerald-500/15 dark:group-data-[state=completed]:text-emerald-300">
        <CheckIcon v-if="step.date && step.key !== row.status" class="size-4" />
        <span v-else>{{ i + 1 }}</span>
      </UiStepperIndicator>
      <UiStepperTitle class="text-[11px] font-medium group-data-[state=inactive]:text-muted-foreground sm:text-xs">{{ stages[step.key] }}</UiStepperTitle>
      <UiStepperDescription class="text-xs text-muted-foreground">{{ step.date ? date.format(new Date(step.date)) : '—' }}</UiStepperDescription>
    </UiStepperItem>
  </UiStepper>
</template>
