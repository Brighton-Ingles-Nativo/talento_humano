<script setup lang="ts">
import { useIntervalFn } from '@vueuse/core'
import type { DateValue } from 'reka-ui'
import { today } from '@internationalized/date'
import { interviewLabel, interviewModes, interviewResults, interviewStates, limaTime, type Interview } from '#shared/utils/interviews'

const props = defineProps<{ items: (Interview & { fullName: string, title: string })[] }>()
defineEmits<{ show: [id: string] }>()
const now = ref(new Date())
useIntervalFn(() => { now.value = new Date() }, 60000)
const day = shallowRef<DateValue>()
const status = ref('PROGRAMADA')
const search = ref('')
const matches = computed(() => {
  const query = search.value.trim().toLowerCase()
  return props.items.filter(i => (status.value === 'all' || i.status === status.value)
    && [i.fullName, i.title, i.interviewer.name].some(s => s.toLowerCase().includes(query)))
})
const marked = computed(() => new Set(matches.value.map(i => limaTime(i.scheduledAt).slice(0, 10))))
const visible = computed(() => matches.value.filter(i => !day.value || limaTime(i.scheduledAt).startsWith(day.value.toString()))
  .sort((a, b) => {
    const left = Date.parse(a.scheduledAt) - now.value.getTime()
    const right = Date.parse(b.scheduledAt) - now.value.getTime()
    if (left < 0 && right < 0) return right - left
    if (left < 0 || right < 0) return left < 0 ? 1 : -1
    return left - right
  }))
function badge(item: Interview) {
  if (item.result) return interviewResults[item.result]
  if (item.status !== 'PROGRAMADA') return interviewStates[item.status]
  const remaining = Date.parse(item.scheduledAt) - now.value.getTime()
  return remaining < 0 ? 'Por registrar' : remaining <= 86400000 ? 'Próxima' : 'Programada'
}
</script>

<template>
  <div class="grid items-start gap-5 lg:grid-cols-[auto_1fr]">
    <div class="mx-auto w-fit rounded-xl border">
      <UiCalendar v-model="day" locale="es-PE" :marked-dates="marked" />
      <div class="flex justify-between border-t p-2">
        <UiButton size="sm" variant="ghost" @click="day = today('America/Lima')">Hoy</UiButton>
        <UiButton size="sm" variant="ghost" @click="day = undefined">Todas las fechas</UiButton>
      </div>
    </div>
    <section class="min-w-0 space-y-3">
      <div class="flex flex-wrap gap-2">
        <UiInput v-model="search" class="min-w-52 flex-1" placeholder="Buscar postulante, puesto o entrevistador" aria-label="Buscar entrevistas" />
        <UiSelect v-model="status">
          <UiSelectTrigger aria-label="Estado de entrevista"><UiSelectValue /></UiSelectTrigger>
          <UiSelectContent>
            <UiSelectItem value="PROGRAMADA">Pendientes</UiSelectItem>
            <UiSelectItem value="REALIZADA">Finalizadas</UiSelectItem>
            <UiSelectItem value="CANCELADA">Canceladas</UiSelectItem>
            <UiSelectItem value="all">Todas</UiSelectItem>
          </UiSelectContent>
        </UiSelect>
      </div>
      <p class="text-sm text-muted-foreground">{{ day ? day.toString().split('-').reverse().join('/') : 'Todas las fechas' }} · Hora de Lima · {{ visible.length }} entrevistas</p>
      <p v-if="!visible.length" class="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
        {{ items.length ? 'No hay entrevistas con estos filtros.' : 'Abre la ficha de un postulante para programar la primera entrevista.' }}
      </p>
      <button v-for="item in visible" :key="item.id" class="flex w-full flex-wrap items-center gap-3 rounded-xl border p-4 text-left text-sm hover:bg-muted" @click="$emit('show', item.applicationId)">
        <span class="font-medium">{{ interviewLabel(item.scheduledAt) }}</span>
        <span class="min-w-40 flex-1 wrap-anywhere">
          <strong>{{ item.fullName }}</strong> · {{ item.title }}
          <span class="block text-muted-foreground">{{ item.interviewer.name }} · {{ interviewModes[item.mode] }}</span>
        </span>
        <UiBadge :variant="badge(item) === 'Próxima' ? 'default' : 'secondary'">{{ badge(item) }}</UiBadge>
      </button>
    </section>
  </div>
</template>
