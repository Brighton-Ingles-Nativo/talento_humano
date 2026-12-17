<script setup lang="ts">
import { CalendarDaysIcon, PencilIcon, PlusIcon, Trash2Icon } from '@lucide/vue'
import { dayKinds, type DayOff } from '#shared/utils/schedules'

const props = defineProps<{
  items: DayOff[]
  initial: string
  busy: boolean
  save: (body: Record<string, unknown>) => Promise<boolean>
}>()
const emit = defineEmits<{ navigate: [date: string] }>()
const open = ref(false)
const mode = ref<'list' | 'form' | 'remove'>('list')
const selected = ref<DayOff>()
const date = ref('')
const name = ref('')
const kind = ref<DayOff['kind']>('FERIADO')
const year = ref(0)
const entries = computed(() => props.items.filter(d => Number(d.date.slice(0, 4)) === year.value))
function show() {
  year.value = Number(props.initial.slice(0, 4))
  mode.value = 'list'
  open.value = true
}
function edit(day?: DayOff) {
  selected.value = day
  date.value = day?.date ?? (props.initial.startsWith(String(year.value)) ? props.initial : year.value + '-01-01')
  name.value = day?.name ?? ''
  kind.value = day?.kind ?? 'FERIADO'
  mode.value = 'form'
}
async function submit() {
  const removing = mode.value === 'remove'
  if (await props.save({ action: removing ? 'removeDayOff' : 'dayOff', id: selected.value?.id, name: name.value, date: date.value, kind: kind.value })) {
    if (!removing) {
      year.value = Number(date.value.slice(0, 4))
      emit('navigate', date.value)
    }
    mode.value = 'list'
  }
}
</script>

<template>
  <UiButton variant="outline" @click="show"><CalendarDaysIcon /> Calendario laboral</UiButton>
  <UiDialog :open="open" @update:open="v => { if (!busy) open = v }">
    <UiDialogScrollContent>
      <UiDialogHeader>
        <UiDialogTitle>{{ mode === 'list' ? 'Calendario laboral' : mode === 'remove' ? 'Eliminar fecha' : selected ? 'Editar fecha' : 'Agregar fecha' }}</UiDialogTitle>
        <UiDialogDescription>
          {{ mode === 'remove' ? 'Se recuperará la programación habitual de ese día.' : 'Aplica a todas las sedes de la empresa. Los cambios individuales de turno y descanso tienen prioridad.' }}
        </UiDialogDescription>
      </UiDialogHeader>
      <template v-if="mode === 'list'">
        <div class="flex flex-wrap items-center gap-2">
          <UiButton variant="outline" size="sm" :disabled="year <= 1000" aria-label="Año anterior" @click="year--">−</UiButton>
          <strong>{{ year }}</strong>
          <UiButton variant="outline" size="sm" :disabled="year >= 9999" aria-label="Año siguiente" @click="year++">+</UiButton>
          <UiButton size="sm" class="ml-auto" @click="edit()"><PlusIcon /> Agregar fecha</UiButton>
        </div>
        <UiEmpty v-if="!entries.length" class="border"><UiEmptyDescription>Sin feriados ni días no laborables registrados para {{ year }}.</UiEmptyDescription></UiEmpty>
        <div v-else class="divide-y">
          <div v-for="day in entries" :key="day.id" class="flex items-center gap-1 py-2">
            <UiButton variant="ghost" class="h-auto min-w-0 flex-1 flex-col items-start gap-1 text-left" @click="emit('navigate', day.date); open = false">
              <span class="max-w-full truncate">{{ day.name }}</span>
              <span class="text-xs text-muted-foreground">{{ day.date.split('-').reverse().join('/') }} · {{ dayKinds[day.kind] }}</span>
            </UiButton>
            <UiButton variant="ghost" size="icon" :aria-label="'Editar ' + day.name" @click="edit(day)"><PencilIcon /></UiButton>
            <UiButton variant="ghost" size="icon" :aria-label="'Eliminar ' + day.name" @click="selected = day; mode = 'remove'"><Trash2Icon /></UiButton>
          </div>
        </div>
      </template>
      <form v-else class="space-y-4" @submit.prevent="submit">
        <p v-if="mode === 'remove'">{{ selected?.name }} · {{ selected?.date.split('-').reverse().join('/') }}</p>
        <template v-else>
          <UiField><UiFieldLabel for="off-date">Fecha</UiFieldLabel><UiInput id="off-date" v-model="date" type="date" required /></UiField>
          <UiField>
            <UiFieldLabel for="off-kind">Tipo</UiFieldLabel>
            <UiSelect v-model="kind">
              <UiSelectTrigger id="off-kind" class="w-full"><UiSelectValue /></UiSelectTrigger>
              <UiSelectContent><UiSelectItem v-for="(label, key) in dayKinds" :key="key" :value="key">{{ label }}</UiSelectItem></UiSelectContent>
            </UiSelect>
          </UiField>
          <UiField><UiFieldLabel for="off-name">Nombre</UiFieldLabel><UiInput id="off-name" v-model="name" maxlength="80" required /></UiField>
        </template>
        <UiDialogFooter>
          <UiButton type="button" variant="outline" :disabled="busy" @click="mode = 'list'">Volver</UiButton>
          <UiButton type="submit" :disabled="busy" :variant="mode === 'remove' ? 'destructive' : 'default'">{{ mode === 'remove' ? 'Eliminar' : 'Guardar' }}</UiButton>
        </UiDialogFooter>
      </form>
    </UiDialogScrollContent>
  </UiDialog>
</template>
