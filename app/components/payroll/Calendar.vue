<script setup lang="ts">
import { ChevronLeftIcon, ChevronRightIcon, CalendarPlusIcon, Settings2Icon } from '@lucide/vue'
import { calendarFor, dayKinds, isoDay, monday, moveDay, sameGroup, weekdays, type Planner, type Worker } from '#shared/utils/schedules'

const props = defineProps<{ data: Planner, busy: boolean, save: (body: Record<string, unknown>) => Promise<boolean> }>()
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' }).format(new Date())
const cursor = ref(today())
const daysOff = computed(() => new Map(props.data.daysOff.map(d => [d.date, d.name])))
const period = ref('week')
const branch = ref('')
const area = ref('')
const position = ref('')
const search = ref('')
const missing = ref(false)
const selected = ref<string[]>([])
const page = ref(1)
const pageSize = 15
const monthStart = computed(() => cursor.value.slice(0, 7) + '-01')
function monthOffset(n: number) {
  const d = new Date(monthStart.value)
  d.setUTCMonth(d.getUTCMonth() + n)
  return isoDay(d)
}
function navigate(n: number) {
  cursor.value = period.value === 'week' ? moveDay(cursor.value, n * 7) : monthOffset(n)
}
const first = computed(() => period.value === 'week' ? monday(cursor.value) : monthStart.value)
const last = computed(() => period.value === 'week' ? moveDay(first.value, 6) : moveDay(monthOffset(1), -1))
const dates = computed(() => Array.from({ length: 1 + (Date.parse(last.value) - Date.parse(first.value)) / 86400000 }, (_, i) => moveDay(first.value, i)))
const format = new Intl.DateTimeFormat('es-PE', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const label = computed(() => format.format(new Date(first.value)) + ' – ' + format.format(new Date(last.value)) + ', ' + last.value.slice(0, 4))
const groups = computed(() => [...new Map(props.data.workers.map(w => [JSON.stringify([w.branchId, w.area]), w])).values()])
const branches = computed(() => new Map(props.data.workers.map(w => [w.branchId, w.branch])))
const areas = computed(() => [...new Set(groups.value.filter(w => !branch.value || w.branchId === branch.value).map(w => w.area))])
const positions = computed(() => [...new Set(props.data.workers.filter(w => (!branch.value || branch.value === w.branchId) && (!area.value || area.value === w.area)).map(w => w.position))])
const rows = computed(() => props.data.workers.filter(w => w.start <= last.value && (!w.end || w.end >= first.value)
  && (!branch.value || w.branchId === branch.value) && (!area.value || w.area === area.value)
  && (!position.value || w.position === position.value) && w.name.toLowerCase().includes(search.value.trim().toLowerCase()))
  .map((worker) => {
    const at = calendarFor(props.data, worker)
    const cells = dates.value.map(date => ({ date, day: at(date) }))
    return { worker, cells, gap: cells.some(c => c.day?.missing) }
  }))
const gaps = computed(() => rows.value.filter(r => r.gap).length)
const filtered = computed(() => rows.value.filter(r => !missing.value || r.gap))
const visible = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize))
const all = computed(() => !!filtered.value.length && selected.value.length === filtered.value.length)
watch(branch, () => { area.value = '' })
watch([branch, area], () => { position.value = '' })
watch([first, last, search, branch, area, position, missing], () => {
  selected.value = []
  page.value = 1
})
watch(() => props.data, () => {
  selected.value = []
  page.value = 1
})
function toggle(id: string) {
  selected.value = selected.value.includes(id) ? selected.value.filter(v => v !== id) : [...selected.value, id]
}

const titles = { assign: 'Asignar horario', default: 'Horario por sede y área', exception: 'Cambiar un día' }
const action = ref<keyof typeof titles>('assign')
const open = ref(false)
const target = ref<Worker[]>([])
const groupId = ref('')
const group = computed(() => groups.value.find(w => w.id === groupId.value))
const date = ref('')
const choice = ref('')
const exception = ref('rest')
const earliest = computed(() => target.value.reduce((v, w) => w.start > v ? w.start : v, ''))
const latest = computed(() => target.value.reduce((v, w) => w.end && (!v || w.end < v) ? w.end : v, ''))
const currentDefault = computed(() => {
  const g = group.value
  const rule = g && props.data.defaults.find(r => sameGroup(g, r) && r.since <= date.value)
  return props.data.schedules.find(s => s.id === rule?.scheduleId)?.name ?? 'Sin horario'
})
function edit(type: keyof typeof titles, worker?: Worker, day?: string) {
  action.value = type
  target.value = type === 'default' ? [] : worker ? [worker] : filtered.value.filter(r => selected.value.includes(r.worker.id)).map(r => r.worker)
  groupId.value = groups.value.find(w => (!branch.value || w.branchId === branch.value) && (!area.value || w.area === area.value))?.id ?? ''
  const reference = today() >= first.value && today() <= last.value ? today() : first.value
  date.value = day ?? (reference < earliest.value || (latest.value && reference > latest.value) ? earliest.value : reference)
  choice.value = ''
  exception.value = ''
  open.value = true
}
async function submit() {
  const body = {
    action: action.value, date: date.value, ids: target.value.map(w => w.id),
    branchId: group.value?.branchId, area: group.value?.area,
    scheduleId: choice.value === 'inherit' ? null : choice.value, shiftId: exception.value === 'rest' ? null : exception.value,
  }
  if (await props.save(body)) open.value = false
}
</script>

<template>
  <div class="min-w-0 space-y-4">
    <div class="flex flex-wrap items-center gap-2">
      <UiButton variant="outline" size="icon" aria-label="Anterior" @click="navigate(-1)"><ChevronLeftIcon /></UiButton>
      <UiButton variant="outline" size="sm" @click="cursor = today()">Hoy</UiButton>
      <UiButton variant="outline" size="icon" aria-label="Siguiente" @click="navigate(1)"><ChevronRightIcon /></UiButton>
      <span class="mr-auto font-medium capitalize">{{ label }}</span>
      <UiSelect v-model="period">
        <UiSelectTrigger aria-label="Vista"><UiSelectValue /></UiSelectTrigger>
        <UiSelectContent>
          <UiSelectItem value="week">Semana</UiSelectItem>
          <UiSelectItem value="month">Mes</UiSelectItem>
        </UiSelectContent>
      </UiSelect>
      <PayrollDaysOff :items="data.daysOff" :initial="cursor" :save="save" :busy="busy" @navigate="cursor = $event" />
      <UiButton variant="outline" :disabled="!groups.length || !data.schedules.length" @click="edit('default')"><Settings2Icon /> Horario por área</UiButton>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <UiInput v-model="search" class="min-w-44 flex-1" placeholder="Buscar trabajador" aria-label="Buscar trabajador" />
      <UiSelect :model-value="branch ? branch : 'empty'" @update:model-value="branch = $event === 'empty' ? '' : String($event)">
        <UiSelectTrigger aria-label="Sede"><UiSelectValue /></UiSelectTrigger>
        <UiSelectContent>
          <UiSelectItem value="empty">Todas las sedes</UiSelectItem>
          <UiSelectItem v-for="[id, name] in branches" :key="id" :value="id">{{ name }}</UiSelectItem>
        </UiSelectContent>
      </UiSelect>
      <UiSelect :model-value="area ? 'area:' + area : 'empty'" @update:model-value="area = $event === 'empty' ? '' : String($event).slice(5)">
        <UiSelectTrigger aria-label="Área"><UiSelectValue /></UiSelectTrigger>
        <UiSelectContent>
          <UiSelectItem value="empty">Todas las áreas</UiSelectItem>
          <UiSelectItem v-for="a in areas" :key="a" :value="'area:' + a">{{ a }}</UiSelectItem>
        </UiSelectContent>
      </UiSelect>
      <UiSelect :model-value="position ? 'position:' + position : 'empty'" @update:model-value="position = $event === 'empty' ? '' : String($event).slice(9)">
        <UiSelectTrigger aria-label="Cargo"><UiSelectValue /></UiSelectTrigger>
        <UiSelectContent>
          <UiSelectItem value="empty">Todos los cargos</UiSelectItem>
          <UiSelectItem v-for="p in positions" :key="p" :value="'position:' + p">{{ p }}</UiSelectItem>
        </UiSelectContent>
      </UiSelect>
      <UiButton :variant="missing ? 'secondary' : 'outline'" :aria-pressed="missing" @click="missing = !missing">Sin horario <UiBadge variant="secondary">{{ gaps }}</UiBadge></UiButton>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <span class="mr-auto text-sm text-muted-foreground">{{ selected.length ? selected.length + ' seleccionados' : filtered.length + ' trabajadores' }}</span>
      <UiButton v-if="selected.length" variant="outline" size="sm" @click="edit('exception')">Cambiar un día</UiButton>
      <UiButton size="sm" :disabled="!selected.length || !data.schedules.length" @click="edit('assign')"><CalendarPlusIcon /> Asignar horario</UiButton>
    </div>
    <div class="min-w-0 overflow-hidden rounded-xl border">
      <UiTable>
        <UiTableHeader>
          <UiTableRow>
            <UiTableHead class="sticky left-0 z-10 bg-background">
              <div class="flex items-center gap-2"><UiCheckbox :model-value="all" aria-label="Seleccionar todos los resultados" @update:model-value="selected = $event ? filtered.map(r => r.worker.id) : []" />Trabajador</div>
            </UiTableHead>
            <UiTableHead v-for="d in dates" :key="d" class="min-w-24 text-center" :class="d === today() ? 'bg-primary/10 text-primary' : ''">
              {{ weekdays[(new Date(d).getUTCDay() + 6) % 7] }} {{ d.slice(-2) }}
              <span v-if="daysOff.has(d)" class="mx-auto block max-w-36 truncate text-xs text-violet-700 dark:text-violet-300" :title="daysOff.get(d)">{{ daysOff.get(d) }}</span>
            </UiTableHead>
          </UiTableRow>
        </UiTableHeader>
        <UiTableBody>
          <UiTableRow v-for="{ worker, cells } in visible" :key="worker.id">
            <UiTableCell class="sticky left-0 z-10 bg-background">
              <div class="flex items-center gap-2">
                <UiCheckbox :model-value="selected.includes(worker.id)" :aria-label="'Seleccionar ' + worker.name" @update:model-value="toggle(worker.id)" />
                <UiButton variant="ghost" class="h-auto max-w-44 flex-col items-start gap-0 px-1 text-left [&>span]:max-w-full" :title="worker.branch + ' · ' + worker.area + ' · ' + worker.position" @click="edit('assign', worker)">
                  <span class="block truncate font-medium hover:underline">{{ worker.name }}</span>
                  <span class="block truncate text-xs text-muted-foreground">{{ worker.area }} · {{ worker.position }}</span>
                </UiButton>
              </div>
            </UiTableCell>
            <UiTableCell v-for="{ date: d, day } in cells" :key="d" class="p-1 text-center">
              <UiButton
                v-if="day" variant="ghost" class="h-auto w-full flex-col gap-0 rounded-lg px-2 py-2 text-xs hover:ring-1 hover:ring-primary"
                :class="[day.missing ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300' : day.dayOff && !day.exception ? 'bg-violet-500/10 text-violet-700 dark:text-violet-300' : day.shift ? 'bg-primary/10' : 'bg-muted text-muted-foreground', day.exception && 'border border-dashed border-primary']"
                :title="day.exceeds ? 'El turno termina fuera del contrato' : (day.schedule?.name ?? '') + (day.inherited ? ' · Por área' : '')"
                @click="edit('exception', worker, d)"
              >
                <span v-if="day.dayOff && !day.exception" class="font-medium">{{ dayKinds[day.dayOff.kind] }}</span>
                <span v-else class="block max-w-32 truncate font-medium">{{ day.missing ? 'Sin horario' : day.shift?.name ?? 'Descanso' }}</span>
                <span v-if="day.shift" class="tabular-nums">{{ day.shift.start }}–{{ day.shift.end }}{{ day.shift.end < day.shift.start ? '⁺¹' : '' }}</span>
              </UiButton>
              <span v-else class="text-muted-foreground" title="Fuera de contrato">—</span>
            </UiTableCell>
          </UiTableRow>
        </UiTableBody>
      </UiTable>
      <UiEmpty v-if="!filtered.length"><UiEmptyTitle>Sin trabajadores para esta selección</UiEmptyTitle><UiEmptyDescription>Revisa los filtros y la vigencia de los contratos.</UiEmptyDescription></UiEmpty>
    </div>
    <p class="text-xs text-muted-foreground">Selecciona un nombre para asignar un horario o una fecha de su fila para cambiar ese día. El borde discontinuo indica una excepción.</p>
    <OrganizationListPagination v-model="page" :total="filtered.length" :page-size="pageSize" />
    <UiDialog :open="open" @update:open="v => { if (!busy) open = v }">
      <UiDialogScrollContent>
        <UiDialogHeader>
          <UiDialogTitle>{{ titles[action] }}</UiDialogTitle>
          <UiDialogDescription>{{ action === 'default' ? 'Se aplica también a futuras contrataciones. Se respetan los horarios individuales.' : target.length === 1 ? target[0]?.name : target.length + ' trabajadores' }}</UiDialogDescription>
        </UiDialogHeader>
        <form class="space-y-4" @submit.prevent="submit">
          <UiField v-if="action === 'default'">
            <UiFieldLabel for="group">Sede y área</UiFieldLabel>
            <UiSelect v-model="groupId">
              <UiSelectTrigger id="group" class="w-full"><UiSelectValue /></UiSelectTrigger>
              <UiSelectContent>
                <UiSelectItem v-for="g in groups" :key="g.id" :value="g.id">{{ g.branch }} · {{ g.area }}</UiSelectItem>
              </UiSelectContent>
            </UiSelect>
          </UiField>
          <UiField>
            <UiFieldLabel for="effective">{{ action === 'exception' ? 'Fecha' : 'Desde' }}</UiFieldLabel>
            <UiInput id="effective" v-model="date" type="date" :min="earliest" :max="latest" required />
          </UiField>
          <p v-if="earliest && latest && earliest > latest" role="alert">Los contratos no tienen fechas en común.</p>
          <p v-if="target.length === 1 && target[0] && date" class="text-sm text-muted-foreground">
            Horario actual · {{ calendarFor(data, target[0])(date)?.schedule?.name ?? 'Sin horario' }}
          </p>
          <UiField v-if="action === 'exception'">
            <p v-if="daysOff.has(date)" class="text-sm text-muted-foreground">{{ daysOff.get(date) }} · Si asignas un turno, tendrá prioridad sobre el calendario laboral.</p>
            <UiFieldLabel for="override">Turno del día</UiFieldLabel>
            <UiSelect v-model="exception">
              <UiSelectTrigger id="override" class="w-full"><UiSelectValue placeholder="Selecciona un cambio" /></UiSelectTrigger>
              <UiSelectContent>
                <UiSelectItem value="rest">Descanso</UiSelectItem>
                <UiSelectItem value="reset">Restaurar horario habitual</UiSelectItem>
                <UiSelectItem v-for="s in data.shifts" :key="s.id" :value="s.id">{{ s.name }} · {{ s.start }} – {{ s.end }}</UiSelectItem>
              </UiSelectContent>
            </UiSelect>
          </UiField>
          <UiField v-else>
            <UiFieldLabel for="plan">Horario</UiFieldLabel>
            <UiSelect v-model="choice">
              <UiSelectTrigger id="plan" class="w-full"><UiSelectValue placeholder="Selecciona un horario" /></UiSelectTrigger>
              <UiSelectContent>
                <UiSelectItem value="inherit">{{ action === 'default' ? 'Quitar horario predeterminado' : 'Usar horario del área' }}</UiSelectItem>
                <UiSelectItem v-for="s in data.schedules" :key="s.id" :value="s.id">{{ s.name }} · {{ s.days.length / 7 }} sem.</UiSelectItem>
              </UiSelectContent>
            </UiSelect>
            <p v-if="action === 'default'" class="text-sm text-muted-foreground">Vigente en esa fecha · {{ currentDefault }}</p>
            <p class="text-xs text-muted-foreground">Se aplica hasta el siguiente cambio programado o el fin del contrato.</p>
          </UiField>
          <UiDialogFooter>
            <UiButton type="button" variant="outline" :disabled="busy" @click="open = false">Cancelar</UiButton>
            <UiButton type="submit" :disabled="busy || !(action === 'exception' ? exception : choice)">Guardar</UiButton>
          </UiDialogFooter>
        </form>
      </UiDialogScrollContent>
    </UiDialog>
  </div>
</template>
