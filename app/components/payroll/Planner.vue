<script setup lang="ts">
import { CalendarDaysIcon, ClockIcon, CopyIcon, EllipsisIcon, PencilIcon, PlusIcon, RefreshCwIcon, Trash2Icon } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { duration, weekdays, type Schedule, type Shift } from '#shared/utils/schedules'

const props = defineProps<{ companyId: string }>()
const { token } = useAuth()
const headers = { authorization: 'Bearer ' + token.value }
const endpoint = `/api/rrhh/planillas/schedules/${props.companyId}` as const
const { data, error, refresh, status } = useFetch(endpoint, { headers, server: false })
const tab = ref('program')
const busy = ref(false)
const dialog = ref('')
const name = ref('')
const start = ref('')
const end = ref('')
const pause = ref('30')
const weeks = ref<string[][]>([])
const removing = ref<Shift | Schedule>()
const editing = ref<string>()
const minutes = computed(() => duration(start.value, end.value) - Number(pause.value))
const shiftName = (id: string) => data.value?.shifts.find(s => s.id === id)?.name ?? 'Descanso'
function create(item?: Schedule | Shift, edit = false) {
  editing.value = edit ? item?.id : undefined
  name.value = item ? item.name + (edit ? '' : ' (copia)') : ''
  start.value = item && 'start' in item ? item.start : '08:00'
  end.value = item && 'end' in item ? item.end : '17:00'
  pause.value = item && 'breakMinutes' in item ? String(item.breakMinutes) : '60'
  weeks.value = item && 'days' in item
    ? Array.from({ length: item.days.length / 7 }, (_, i) => item.days.slice(i * 7, i * 7 + 7))
    : [weekdays.map((_, i) => i < 5 ? data.value?.shifts[0]?.id ?? '' : '')]
  dialog.value = tab.value
}
function remove(item: Schedule | Shift) {
  removing.value = item
  dialog.value = 'remove'
}
async function save(body: Record<string, unknown>) {
  if (busy.value) return false
  busy.value = true
  try {
    await $fetch(endpoint, { method: 'POST', headers, body })
    await refresh()
    dialog.value = ''
    toast.success('Cambios guardados')
    return true
  }
  catch (err) {
    toast.error((err as { data?: { message?: string } }).data?.message ?? 'No se pudieron guardar los cambios.')
    return false
  }
  finally {
    busy.value = false
  }
}
function submit() {
  if (dialog.value === 'remove') return save({ action: tab.value === 'shift' ? 'removeShift' : 'removeSchedule', id: removing.value?.id })
  const fields = { id: editing.value, name: name.value }
  if (dialog.value === 'shift') return save({ action: 'shift', ...fields, start: start.value, end: end.value, breakMinutes: Number(pause.value) })
  return save({ action: 'schedule', ...fields, days: weeks.value.flat() })
}
</script>

<template>
  <div class="min-w-0 space-y-5">
    <header class="flex flex-wrap items-center justify-between gap-2">
      <h1 class="text-2xl font-semibold tracking-tight">Horarios y turnos</h1>
      <UiButton variant="outline" :disabled="status === 'pending'" @click="refresh()"><RefreshCwIcon /> Actualizar</UiButton>
    </header>
    <p v-if="error" role="alert">No se pudo cargar la programación.</p>
    <UiSkeleton v-else-if="!data" class="h-56" />
    <UiTabs v-else v-model="tab" class="min-w-0 gap-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <UiTabsList>
          <UiTabsTrigger value="program">Programación</UiTabsTrigger>
          <UiTabsTrigger value="schedule">Horarios</UiTabsTrigger>
          <UiTabsTrigger value="shift">Turnos</UiTabsTrigger>
        </UiTabsList>
        <UiButton v-if="tab !== 'program' && (tab === 'shift' || data.shifts.length)" @click="create()">
          <PlusIcon /> {{ tab === 'shift' ? 'Nuevo turno' : 'Nuevo horario' }}
        </UiButton>
      </div>
      <UiTabsContent value="program" class="min-w-0">
        <div v-if="!data.schedules.length" class="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/40 p-4 text-sm">
          {{ data.shifts.length ? 'Combina los turnos y descansos en un horario semanal.' : 'Crea el primer turno para empezar a programar al personal contratado.' }}
          <UiButton size="sm" @click="tab = data.shifts.length ? 'schedule' : 'shift'; create()"><PlusIcon /> {{ data.shifts.length ? 'Crear horario' : 'Crear turno' }}</UiButton>
        </div>
        <PayrollCalendar :data="data" :save="save" :busy="busy" />
      </UiTabsContent>
      <UiTabsContent value="shift" class="@container min-w-0">
        <UiEmpty v-if="!data.shifts.length" class="border"><UiEmptyTitle>Aún no hay turnos</UiEmptyTitle><UiEmptyDescription>Define la entrada, la salida y los minutos de refrigerio.</UiEmptyDescription></UiEmpty>
        <div v-else class="grid grid-cols-1 gap-4 @min-[37rem]:grid-cols-2 @min-[56rem]:grid-cols-3">
          <UiCard v-for="s in data.shifts" :key="s.id" class="min-w-0 gap-3">
            <UiCardHeader class="flex items-center justify-between gap-2">
              <UiCardTitle class="flex min-w-0 items-center gap-2">
                <ClockIcon class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span class="wrap-anywhere">{{ s.name }}</span>
              </UiCardTitle>
              <UiDropdownMenu>
                <UiDropdownMenuTrigger as-child>
                  <UiButton variant="ghost" size="icon" :aria-label="'Acciones del turno ' + s.name">
                    <EllipsisIcon aria-hidden="true" />
                  </UiButton>
                </UiDropdownMenuTrigger>
                <UiDropdownMenuContent align="end">
                  <UiDropdownMenuItem @select="create(s, true)"><PencilIcon /> Editar</UiDropdownMenuItem>
                  <UiDropdownMenuItem @select="create(s)"><CopyIcon /> Duplicar</UiDropdownMenuItem>
                  <UiDropdownMenuSeparator />
                  <UiDropdownMenuItem variant="destructive" @select="remove(s)"><Trash2Icon /> Eliminar</UiDropdownMenuItem>
                </UiDropdownMenuContent>
              </UiDropdownMenu>
            </UiCardHeader>
            <UiCardContent class="mt-auto space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-xl font-semibold whitespace-nowrap tabular-nums">{{ s.start }} – {{ s.end }}</span>
                <UiBadge v-if="s.end < s.start" variant="secondary">+1 día</UiBadge>
              </div>
              <p class="text-sm text-muted-foreground">{{ s.breakMinutes }} min de refrigerio</p>
            </UiCardContent>
          </UiCard>
        </div>
      </UiTabsContent>
      <UiTabsContent value="schedule" class="min-w-0 space-y-4">
        <UiEmpty v-if="!data.schedules.length" class="border">
          <UiEmptyTitle>Aún no hay horarios</UiEmptyTitle>
          <UiButton v-if="!data.shifts.length" @click="tab = 'shift'; create()">Crear primer turno</UiButton>
        </UiEmpty>
        <UiCard v-for="s in data.schedules" :key="s.id" class="min-w-0 gap-3">
          <UiCardHeader class="flex flex-wrap items-center gap-2">
            <CalendarDaysIcon class="size-4" /><UiCardTitle class="mr-auto wrap-anywhere">{{ s.name }}</UiCardTitle>
            <UiButton variant="outline" size="sm" @click="create(s, true)">Editar</UiButton>
            <UiButton variant="outline" size="sm" @click="create(s)"><CopyIcon /> Duplicar</UiButton>
            <UiButton variant="ghost" size="icon" :aria-label="'Eliminar ' + s.name" @click="remove(s)"><Trash2Icon /></UiButton>
          </UiCardHeader>
          <UiCardContent class="min-w-0 overflow-auto">
            <div class="grid min-w-[600px] grid-cols-7 gap-2 text-center text-sm">
              <strong v-for="d in weekdays" :key="d">{{ d }}</strong>
              <span v-for="(id, i) in s.days" :key="i" class="rounded-md p-2 wrap-anywhere" :class="id ? 'bg-primary/10' : 'bg-muted text-muted-foreground'">{{ shiftName(id) }}</span>
            </div>
          </UiCardContent>
        </UiCard>
      </UiTabsContent>
    </UiTabs>
    <UiDialog :open="!!dialog" @update:open="v => { if (!v && !busy) dialog = '' }">
      <UiDialogScrollContent>
        <UiDialogHeader>
          <UiDialogTitle>{{ dialog === 'remove' ? 'Eliminar registro' : (editing ? 'Editar ' : 'Nuevo ') + (dialog === 'shift' ? 'turno' : 'horario') }}</UiDialogTitle>
          <UiDialogDescription>{{ dialog === 'remove' ? 'Se eliminará ' + removing?.name + ' si no está en uso.' : dialog === 'shift' ? 'Una salida anterior a la entrada corresponde al día siguiente.' : 'La rotación comienza en la semana de la asignación y se repite en orden.' }}</UiDialogDescription>
        </UiDialogHeader>
        <form class="space-y-4" @submit.prevent="submit">
          <UiField v-if="dialog !== 'remove'"><UiFieldLabel for="work-name">Nombre</UiFieldLabel><UiInput id="work-name" v-model="name" required maxlength="80" /></UiField>
          <template v-if="dialog === 'shift'">
            <div class="grid grid-cols-2 gap-3">
              <UiField><UiFieldLabel for="work-start">Entrada</UiFieldLabel><UiInput id="work-start" v-model="start" type="time" required /></UiField>
              <UiField><UiFieldLabel for="work-end">Salida</UiFieldLabel><UiInput id="work-end" v-model="end" type="time" required /></UiField>
            </div>
            <UiField><UiFieldLabel for="work-break">Refrigerio en minutos</UiFieldLabel><UiInput id="work-break" v-model="pause" type="number" min="0" required /></UiField>
            <p class="text-sm text-muted-foreground">{{ minutes > 0 ? Math.floor(minutes / 60) + ' h ' + minutes % 60 + ' min de trabajo' : 'Revisa la duración del turno' }}</p>
          </template>
          <template v-if="dialog === 'schedule'">
            <fieldset v-for="(week, i) in weeks" :key="i" class="space-y-2 rounded-xl border p-3">
              <div class="flex items-center justify-between"><strong>Semana {{ i + 1 }}</strong>
                <UiButton v-if="weeks.length > 1" type="button" variant="ghost" size="sm" @click="weeks.splice(i, 1)">Quitar</UiButton>
              </div>
              <label v-for="(day, j) in weekdays" :key="day" class="flex items-center gap-3 text-sm">
                <span class="w-9">{{ day }}</span>
                <UiSelect :model-value="week[j] ? week[j] : 'empty'" @update:model-value="week[j] = $event === 'empty' ? '' : String($event)">
                  <UiSelectTrigger class="min-w-0 flex-1" :aria-label="day"><UiSelectValue /></UiSelectTrigger>
                  <UiSelectContent>
                    <UiSelectItem value="empty">Descanso</UiSelectItem>
                    <UiSelectItem v-for="s in data?.shifts" :key="s.id" :value="s.id">{{ s.name }} · {{ s.start }} – {{ s.end }}</UiSelectItem>
                  </UiSelectContent>
                </UiSelect>
              </label>
            </fieldset>
            <UiButton type="button" variant="outline" @click="weeks.push([...weeks[weeks.length - 1]!])"><PlusIcon /> Añadir semana de rotación</UiButton>
          </template>
          <UiDialogFooter>
            <UiButton type="button" variant="outline" :disabled="busy" @click="dialog = ''">Cancelar</UiButton>
            <UiButton type="submit" :disabled="busy" :variant="dialog === 'remove' ? 'destructive' : 'default'">{{ dialog === 'remove' ? 'Eliminar' : 'Guardar' }}</UiButton>
          </UiDialogFooter>
        </form>
      </UiDialogScrollContent>
    </UiDialog>
  </div>
</template>
