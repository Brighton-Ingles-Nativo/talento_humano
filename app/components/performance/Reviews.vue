<script setup lang="ts">
import { CalendarDaysIcon, ClipboardListIcon, UsersIcon, ChartNoAxesCombinedIcon, PlusIcon, RefreshCwIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'
import type { ReviewQuestion } from '#shared/utils/performance'
import { limaTime } from '#shared/utils/interviews'

const props = defineProps<{ companyId: string }>()
const { token } = useAuth()
const headers = { authorization: 'Bearer ' + token.value }
const url = `/api/rrhh/desempeno/${props.companyId}` as const
const { data, refresh, error, status } = useFetch(url, { headers, server: false })
type Catalog = NonNullable<typeof data.value>
type Review = Catalog['reviews'][number]
type Form = Catalog['forms'][number]
type Period = Catalog['periods'][number]
const tab = ref('periods')
const selected = ref('')
const period = computed(() => data.value?.periods.find(p => p.id === selected.value))
const rows = computed(() => data.value?.reviews.filter(r => r.periodId === selected.value) ?? [])
const byPeriod = (id: string) => data.value?.periods.find(p => p.id === id)
const byForm = (id: string) => data.value?.forms.find(f => f.id === id)
const day = (s: string) => s.slice(0, 10)
const display = (s: string) => day(s).split('-').reverse().join('/')
function phase(p: Period) {
  const today = data.value!.today
  return day(p.start) > today ? 'Programado' : day(p.end) < today ? 'Cerrado' : 'Vigente'
}
watch(data, d => {
  if (!d || period.value) return
  selected.value = (d.periods.find(p => phase(p) === 'Vigente') ?? d.periods[0])?.id ?? ''
}, { immediate: true })
const busy = ref(false)
const message = ref('')
const modal = ref('')
const mine = ref(false)
const self = (r: Review) => r.employeeId === data.value?.me
const upwardTask = (r: Review) => r.upward.find(a => a.employeeId === data.value?.me)
const sent = (r: Review) => upwardTask(r)?.sentAt ?? (self(r) ? r.selfAt : r.managerAt)
const percent = (score?: number) => score === undefined ? '—' : score * 20 + '%'
const tasks = computed(() => data.value?.reviews.filter(r => data.value?.me && ((self(r) && r.selfWeight > 0) || upwardTask(r) || r.supervisorId === data.value.me)) ?? [])
const pending = computed(() => tasks.value.filter(r => phase(byPeriod(r.periodId)!) === 'Vigente' && !sent(r)))
const answering = ref<Review>()
const scores = ref<string[]>([])
const comment = ref('')
const remove = ref<Review>()
const details = ref<Review>()
const history = computed(() => data.value?.periods.flatMap(p => {
  const r = data.value?.reviews.find(r => r.employeeId === details.value?.employeeId && r.periodId === p.id)
  return r?.result ? [{ title: p.title, score: r.result.score, form: byForm(r.formId)?.title }] : []
}) ?? [])
const follow = reactive({ feedback: '', plan: '', deadline: '', resolved: false, decision: '', continuity: '' })
const periodForm = reactive({ id: '', title: '', start: '', end: '' })
const form = reactive({ id: '', title: '', questions: [] as ReviewQuestion[] })
const presets = [
  { competency: 'Responsabilidad', prompt: 'Cumple los compromisos asumidos dentro del plazo acordado.', weight: 1 },
  { competency: 'Puntualidad', prompt: 'Respeta el horario de trabajo asignado.', weight: 1 },
  { competency: 'Productividad', prompt: 'Alcanza las metas establecidas para su puesto.', weight: 1 },
  { competency: 'Trabajo en equipo', prompt: 'Colabora con sus compañeros para cumplir los objetivos del área.', weight: 1 },
]
const bank = computed(() => Array.from(new Map([...presets, ...(data.value?.forms.flatMap(f => f.questions) ?? [])].map(q => [q.competency + q.prompt, q])).values()))
const formId = ref('')
const supervisor = ref('saved')
const mode = ref('both')
const weight = ref(50)
const objective = ref('')
const chosen = ref<string[]>([])
const query = ref('')
const resultQuery = ref('')
const filters = reactive({ branch: '*', area: '*', position: '*' })
const labels = { branch: 'Sedes', area: 'Áreas', position: 'Cargos' }
const available = computed(() => data.value?.workers.filter(w => !rows.value.some(r => r.employeeId === w.id)) ?? [])
const filtered = computed(() => available.value.filter(w => (Object.keys(filters) as (keyof typeof filters)[]).every(k => filters[k] === '*' || filters[k] === w[k])
  && (w.name + ' ' + w.dni).toLowerCase().includes(query.value.trim().toLowerCase())))
const chosenWorkers = computed(() => filtered.value.filter(w => chosen.value.includes(w.id)))
const boss = (id: string | null) => data.value?.workers.find(w => w.id === id)?.name
const invalid = computed(() => mode.value === 'upward' ? chosenWorkers.value.some(w => !data.value?.workers.some(e => e.supervisorId === w.id)) : mode.value !== 'self' && chosenWorkers.value.some(w => {
  const id = supervisor.value === 'saved' ? w.supervisorId : supervisor.value
  return !boss(id) || id === w.id
}))
const results = computed(() => rows.value.filter(r => [r.employee.fullName, r.employee.dni, r.area, r.branch, r.position].join(' ').toLowerCase().includes(resultQuery.value.trim().toLowerCase())))
watch([selected, filters, query], () => { chosen.value = []; message.value = '' })
watch(selected, () => { supervisor.value = 'saved'; objective.value = ''; resultQuery.value = '' })
watch(tab, () => { message.value = '' })
function editPeriod(p?: Period) {
  Object.assign(periodForm, { id: p?.id ?? '', title: p?.title ?? '', start: p ? day(p.start) : data.value?.today, end: p ? day(p.end) : '' })
  message.value = ''
  modal.value = 'period'
}
function editForm(f?: Form, copy = false) {
  form.id = copy ? '' : f?.id ?? ''
  form.title = f ? (copy ? 'Copia de ' : '') + f.title : ''
  form.questions = (f?.questions ?? presets).map(q => ({ ...q }))
  message.value = ''
  modal.value = 'form'
}
function openReview(r: Review) {
  message.value = ''
  details.value = r
  Object.assign(follow, { feedback: r.feedback, plan: r.plan, deadline: r.deadline ? day(r.deadline) : '', resolved: r.resolved, decision: r.decision, continuity: r.continuity ?? '' })
}
function answer(r: Review) {
  answering.value = r
  scores.value = byForm(r.formId)!.questions.map(() => '')
  comment.value = ''
  message.value = ''
  modal.value = 'answer'
}
async function send(action: string, body: object) {
  if (busy.value) return
  busy.value = true
  message.value = ''
  try {
    const response = await $fetch(url, { method: 'POST', headers, body: { action, ...body } })
    modal.value = ''
    details.value = undefined
    remove.value = undefined
    await refresh()
    if (action === 'period') selected.value = response.id
    if (action === 'form') formId.value = response.id
    if (action === 'assign') { chosen.value = []; tab.value = 'results' }
    toast.success(action === 'answer' ? 'Evaluación enviada' : 'Cambios guardados')
  }
  catch (e) { message.value = (e as { data?: { message?: string } }).data?.message ?? 'No se pudieron guardar los cambios.' }
  finally { busy.value = false }
}
function assign() {
  send('assign', { mode: mode.value, periodId: selected.value, formId: formId.value, employees: chosenWorkers.value.map(w => w.id), objective: objective.value,
    selfWeight: mode.value === 'self' ? 100 : mode.value === 'manager' ? 0 : weight.value, supervisorId: supervisor.value === 'saved' ? null : supervisor.value })
}
function progress(r: Review) {
  if (r.reviewedAt) return 'Revisada'
  if (r.result) return 'Lista para revisión'
  if (r.upward.length) return 'Subordinados · ' + r.upward.filter(a => a.sentAt).length + '/' + r.upward.length
  if (r.selfWeight > 0 && !r.selfAt && r.supervisorId && !r.managerAt) return 'Faltan ambas respuestas'
  return !r.selfAt && r.selfWeight > 0 ? 'Falta autoevaluación' : 'Falta el superior'
}
</script>

<template>
  <div class="min-w-0 space-y-5">
    <header class="flex flex-wrap items-center gap-2">
      <h1 class="mr-auto text-2xl font-semibold">{{ mine ? 'Mis evaluaciones' : 'Evaluación de desempeño' }}</h1>
      <UiButton variant="outline" size="icon" aria-label="Actualizar" :disabled="busy || status === 'pending'" @click="refresh()"><RefreshCwIcon /></UiButton>
      <UiButton variant="outline" @click="mine = !mine">{{ mine ? 'Volver a gestión' : 'Mis evaluaciones (' + pending.length + ')' }}</UiButton>
    </header>
    <p v-if="error" role="alert">No se pudo cargar la información. Pulsa Actualizar.</p>
    <UiSkeleton v-else-if="!data" class="h-48" />
    <template v-else-if="mine">
      <UiEmpty v-if="!tasks.length" class="border"><UiEmptyTitle>No tienes evaluaciones asignadas</UiEmptyTitle></UiEmpty>
      <UiCard v-for="r in tasks" :key="r.id" class="gap-2 p-4">
        <strong>{{ self(r) ? 'Autoevaluación' : r.employee.fullName }} · {{ byPeriod(r.periodId)?.title }}</strong>
        <p class="text-sm">{{ byForm(r.formId)?.title }} · {{ display(byPeriod(r.periodId)!.start) }} al {{ display(byPeriod(r.periodId)!.end) }}</p>
        <UiButton v-if="pending.includes(r)" class="w-fit" @click="answer(r)">Responder</UiButton>
        <UiBadge v-else variant="secondary">{{ sent(r) ? 'Enviada' : phase(byPeriod(r.periodId)!) }}</UiBadge>
        <template v-if="self(r) && r.reviewedAt">
          <strong>Resultado · {{ r.result?.score }}%</strong>
          <p v-if="r.continuity">Continuidad laboral · {{ r.continuity === 'CONTINUA' ? 'Continúa' : 'No continúa' }}</p>
          <p>{{ r.feedback }}</p><p v-if="r.plan">{{ r.plan }} · {{ r.resolved ? 'Cumplido' : 'Hasta ' + display(r.deadline!) }}</p>
        </template>
      </UiCard>
    </template>
    <UiTabs v-else v-model="tab" class="min-w-0 gap-4">
      <UiTabsList class="h-auto max-w-full flex-wrap">
        <UiTabsTrigger value="periods"><CalendarDaysIcon /> Periodos</UiTabsTrigger>
        <UiTabsTrigger value="forms"><ClipboardListIcon /> Formularios</UiTabsTrigger>
        <UiTabsTrigger value="assign"><UsersIcon /> Asignaciones</UiTabsTrigger>
        <UiTabsTrigger value="results"><ChartNoAxesCombinedIcon /> Resultados</UiTabsTrigger>
      </UiTabsList>
      <UiTabsContent value="periods" class="space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2"><h2 class="font-semibold">Periodos de evaluación</h2><UiButton @click="editPeriod()"><PlusIcon /> Nuevo periodo</UiButton></div>
        <UiEmpty v-if="!data.periods.length" class="border">
          <UiEmptyTitle>Define las fechas de evaluación</UiEmptyTitle>
          <UiEmptyDescription>Crea un periodo, prepara el formulario y asigna los trabajadores. Cada evaluador responderá desde Mis evaluaciones.</UiEmptyDescription>
        </UiEmpty>
        <UiCard v-for="p in data.periods" :key="p.id" class="flex flex-row flex-wrap items-center gap-3 p-4">
          <div class="mr-auto space-y-1"><strong>{{ p.title }}</strong> <UiBadge variant="secondary">{{ phase(p) }}</UiBadge>
            <p class="text-sm text-muted-foreground">{{ display(p.start) }} al {{ display(p.end) }} · {{ data.reviews.filter(r => r.periodId === p.id && r.result).length }}/{{ data.reviews.filter(r => r.periodId === p.id).length }} completas</p>
          </div>
          <UiButton variant="ghost" @click="editPeriod(p)">Editar</UiButton>
          <UiButton v-if="phase(p) !== 'Cerrado'" variant="outline" @click="selected = p.id; tab = data.forms.length ? 'assign' : 'forms'">{{ data.forms.length ? 'Asignar' : 'Preparar formulario' }}</UiButton>
          <UiButton @click="selected = p.id; tab = 'results'">Ver resultados</UiButton>
        </UiCard>
      </UiTabsContent>
      <UiTabsContent value="forms" class="space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2"><h2 class="font-semibold">Formularios reutilizables</h2><UiButton @click="editForm()"><PlusIcon /> Nuevo formulario</UiButton></div>
        <UiEmpty v-if="!data.forms.length" class="border"><UiEmptyTitle>Crea el primer formulario</UiEmptyTitle><UiEmptyDescription>Empieza con cuatro preguntas editables y ajusta sus pesos.</UiEmptyDescription></UiEmpty>
        <UiCard v-for="f in data.forms" :key="f.id" class="gap-3 p-4">
          <div class="flex flex-wrap items-center gap-2"><strong class="mr-auto">{{ f.title }} · {{ f.questions.length }} preguntas</strong>
            <UiButton v-if="!data.reviews.some(r => r.formId === f.id)" variant="ghost" @click="editForm(f)">Editar</UiButton>
            <UiButton variant="outline" @click="editForm(f, true)">Duplicar</UiButton>
            <UiButton @click="formId = f.id; tab = 'assign'">Usar formulario</UiButton>
          </div>
          <details class="text-sm"><summary class="cursor-pointer">Ver competencias y preguntas</summary><p v-for="(q, i) in f.questions" :key="i" class="mt-2">{{ q.competency }} · {{ q.prompt }} · Peso {{ q.weight }}</p></details>
        </UiCard>
      </UiTabsContent>
      <template v-if="tab === 'assign' || tab === 'results'">
        <UiSelect v-if="data.periods.length" v-model="selected">
          <UiSelectTrigger class="w-full sm:max-w-md" aria-label="Periodo"><UiSelectValue /></UiSelectTrigger>
          <UiSelectContent><UiSelectItem v-for="p in data.periods" :key="p.id" :value="p.id">{{ p.title }} · {{ phase(p) }}</UiSelectItem></UiSelectContent>
        </UiSelect>
        <UiEmpty v-else class="border"><UiEmptyTitle>Primero crea un periodo</UiEmptyTitle><UiButton @click="editPeriod()">Nuevo periodo</UiButton></UiEmpty>
      </template>
      <UiTabsContent v-if="period" value="assign" class="space-y-4">
        <UiEmpty v-if="phase(period) === 'Cerrado'" class="border"><UiEmptyTitle>El periodo ya terminó</UiEmptyTitle><UiButton @click="editPeriod(period)">Editar fechas</UiButton></UiEmpty>
        <UiEmpty v-else-if="!data.forms.length" class="border"><UiEmptyTitle>Necesitas un formulario</UiEmptyTitle><UiButton @click="editForm()">Crear formulario</UiButton></UiEmpty>
        <form v-else-if="available.length" class="space-y-4" @submit.prevent="assign">
          <UiCard class="grid gap-4 p-4 sm:grid-cols-2">
            <UiField><UiFieldLabel>Formulario</UiFieldLabel>
              <UiSelect v-model="formId"><UiSelectTrigger class="w-full"><UiSelectValue placeholder="Selecciona un formulario" /></UiSelectTrigger>
                <UiSelectContent><UiSelectItem v-for="f in data.forms" :key="f.id" :value="f.id">{{ f.title }}</UiSelectItem></UiSelectContent>
              </UiSelect>
            </UiField>
            <UiField><UiFieldLabel>¿Quién evalúa?</UiFieldLabel>
              <UiSelect v-model="mode"><UiSelectTrigger class="w-full"><UiSelectValue /></UiSelectTrigger>
                <UiSelectContent><UiSelectItem value="upward">Subordinados evalúan al jefe</UiSelectItem><UiSelectItem value="both">Superior y trabajador</UiSelectItem><UiSelectItem value="manager">Solo superior</UiSelectItem><UiSelectItem value="self">Solo autoevaluación</UiSelectItem></UiSelectContent>
              </UiSelect>
            </UiField>
            <p v-if="mode === 'upward'" class="text-sm text-muted-foreground sm:col-span-2">Selecciona los jefes evaluados. Cada subordinado con contrato vigente recibirá el formulario en Mis evaluaciones. Sus respuestas tienen el mismo peso.</p>
            <UiField v-if="mode !== 'self' && mode !== 'upward'"><UiFieldLabel>Superior directo</UiFieldLabel>
              <UiSelect v-model="supervisor"><UiSelectTrigger class="w-full"><UiSelectValue /></UiSelectTrigger>
                <UiSelectContent><UiSelectItem value="saved">Usar el superior de cada contrato</UiSelectItem>
                  <UiSelectItem v-for="w in data.workers" :key="w.id" :value="w.id">{{ w.name }} · {{ w.position }} · {{ w.dni }}</UiSelectItem>
                </UiSelectContent>
              </UiSelect>
              <UiFieldDescription v-if="supervisor !== 'saved'">Se actualizará el superior en los contratos seleccionados para los próximos periodos.</UiFieldDescription>
            </UiField>
            <UiField v-if="mode === 'both'"><UiFieldLabel for="percent">Autoevaluación (%) · Superior {{ 100 - weight }}%</UiFieldLabel><UiInput id="percent" v-model="weight" type="number" min="1" max="99" required /></UiField>
            <UiField class="sm:col-span-2"><UiFieldLabel for="goal">Objetivo para los seleccionados (opcional)</UiFieldLabel><UiTextarea id="goal" v-model="objective" maxlength="1000" /></UiField>
          </UiCard>
          <div class="flex flex-wrap gap-2">
            <UiInput v-model="query" class="min-w-44 flex-1" placeholder="Nombre o DNI" aria-label="Buscar trabajadores" />
            <UiSelect v-for="(name, key) in labels" :key="key" v-model="filters[key]">
              <UiSelectTrigger :aria-label="name"><UiSelectValue /></UiSelectTrigger>
              <UiSelectContent><UiSelectItem value="*">{{ name }} · Todos</UiSelectItem>
                <UiSelectItem v-for="v in new Set(available.map(w => w[key]))" :key="v" :value="v">{{ v }}</UiSelectItem>
              </UiSelectContent>
            </UiSelect>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <label class="flex items-center gap-2 text-sm"><UiCheckbox :model-value="!!filtered.length && chosen.length === filtered.length" @update:model-value="v => chosen = v ? filtered.map(w => w.id) : []" /> Seleccionar resultados ({{ filtered.length }})</label>
            <UiButton type="submit" :disabled="busy || !formId || !chosenWorkers.length || invalid">Asignar ({{ chosenWorkers.length }})</UiButton>
          </div>
          <UiFieldError v-if="invalid">{{ mode === 'upward' ? 'Selecciona jefes con subordinados vigentes.' : 'Selecciona un superior vigente distinto de los trabajadores evaluados.' }}</UiFieldError>
          <UiFieldError v-if="message && !modal && !remove">{{ message }}</UiFieldError>
          <label v-for="w in filtered" :key="w.id" class="flex cursor-pointer flex-wrap items-center gap-3 border-b pb-3 text-sm">
            <UiCheckbox :model-value="chosen.includes(w.id)" @update:model-value="v => chosen = v ? [...chosen, w.id] : chosen.filter(id => id !== w.id)" />
            <span class="mr-auto"><strong>{{ w.name }}</strong> · {{ w.dni }}<br>{{ w.branch }} / {{ w.area }} / {{ w.position }}</span>
            <span v-if="mode !== 'self' && mode !== 'upward'" class="text-muted-foreground">{{ boss(supervisor === 'saved' ? w.supervisorId : supervisor) ?? 'Sin superior asignado' }}</span>
          </label>
        </form>
        <p v-else class="text-sm">No quedan trabajadores con contrato vigente por asignar.</p>
        <h3 class="font-semibold">Asignados ({{ rows.length }})</h3>
        <div v-for="r in rows" :key="r.id" class="flex flex-wrap items-center gap-2 border-b pb-3 text-sm">
          <div class="mr-auto"><strong>{{ r.employee.fullName }}</strong> · {{ byForm(r.formId)?.title }}
            <p>{{ r.upward.length ? r.upward.length + ' subordinados asignados' : '' }}{{ r.selfWeight ? 'Autoevaluación ' + r.selfWeight + '% ' : '' }}{{ r.supervisor ? 'Superior · ' + r.supervisor.fullName + ' (' + (100 - r.selfWeight) + '%)' : '' }}</p>
          </div>
          <UiBadge variant="secondary">{{ progress(r) }}</UiBadge>
          <UiButton v-if="!r.selfAt && !r.managerAt && !r.upward.some(a => a.sentAt)" size="sm" variant="outline" @click="message = ''; remove = r">Retirar</UiButton>
        </div>
      </UiTabsContent>
      <UiTabsContent v-if="period" value="results" class="min-w-0 space-y-4">
        <UiEmpty v-if="!rows.length" class="border"><UiEmptyTitle>Sin evaluaciones asignadas</UiEmptyTitle><UiButton @click="tab = 'assign'">Ver asignaciones</UiButton></UiEmpty>
        <template v-else>
          <div class="flex flex-wrap gap-2 text-sm">
            <UiBadge variant="secondary">Completas {{ rows.filter(r => r.result).length }}/{{ rows.length }}</UiBadge>
            <UiBadge variant="outline">Pendientes de revisión {{ rows.filter(r => r.result && !r.reviewedAt).length }}</UiBadge>
            <UiBadge variant="outline">Planes en curso {{ rows.filter(r => r.plan && !r.resolved).length }}</UiBadge>
          </div>
          <UiInput v-model="resultQuery" placeholder="Buscar por trabajador, DNI, sede, área o cargo" aria-label="Buscar resultados" />
          <UiTable>
            <UiTableHeader><UiTableRow><UiTableHead>Trabajador</UiTableHead><UiTableHead>Evaluador</UiTableHead><UiTableHead>Estado</UiTableHead><UiTableHead>Nota</UiTableHead><UiTableHead>Plan de mejora</UiTableHead></UiTableRow></UiTableHeader>
            <UiTableBody>
              <UiTableRow v-for="r in results" :key="r.id" class="cursor-pointer" @click="openReview(r)">
                <UiTableCell><UiButton variant="link" class="h-auto p-0">{{ r.employee.fullName }}</UiButton><p class="text-xs text-muted-foreground">{{ r.area }} · {{ r.position }}</p></UiTableCell>
                <UiTableCell>{{ r.upward.length ? r.upward.length + ' subordinados' : r.supervisor?.fullName ?? '—' }}</UiTableCell>
                <UiTableCell><UiBadge :variant="r.result ? 'default' : 'secondary'">{{ progress(r) }}</UiBadge></UiTableCell>
                <UiTableCell>{{ r.result ? r.result.score + '%' : '—' }}</UiTableCell>
                <UiTableCell>{{ !r.deadline ? '—' : r.resolved ? 'Cumplido' : (day(r.deadline) < data.today ? 'Vencido · ' : 'Hasta ') + display(r.deadline) }}</UiTableCell>
              </UiTableRow>
            </UiTableBody>
          </UiTable>
        </template>
      </UiTabsContent>
    </UiTabs>
    <UiDialog :open="!!modal" @update:open="v => { if (!v && !busy) { modal = ''; message = '' } }">
      <UiDialogScrollContent class="min-w-0 grid-cols-1 p-4" :class="{ 'max-w-2xl': modal !== 'period' }">
        <UiDialogHeader class="pr-8">
          <UiDialogTitle>{{ modal === 'period' ? periodForm.id ? 'Editar periodo' : 'Nuevo periodo' : modal === 'form' ? form.id ? 'Editar formulario' : 'Nuevo formulario' : answering?.employee.fullName }}</UiDialogTitle>
          <UiDialogDescription>{{ modal === 'period' ? 'Los evaluadores podrán responder entre ambas fechas.' : modal === 'form' ? 'Una pregunta con peso 2 vale el doble que una con peso 1.' : 'Escala de 20% a 100%. El envío es definitivo.' }}</UiDialogDescription>
        </UiDialogHeader>
        <form v-if="modal === 'period'" class="space-y-4" @submit.prevent="send('period', periodForm)">
          <UiField><UiFieldLabel for="period-title">Nombre</UiFieldLabel><UiInput id="period-title" v-model="periodForm.title" maxlength="150" required /></UiField>
          <div class="grid gap-3 sm:grid-cols-2">
            <UiField><UiFieldLabel for="start">Inicio</UiFieldLabel><UiInput id="start" v-model="periodForm.start" type="date" required /></UiField>
            <UiField><UiFieldLabel for="end">Cierre</UiFieldLabel><UiInput id="end" v-model="periodForm.end" type="date" :min="periodForm.start" required /></UiField>
          </div>
          <UiFieldError v-if="message">{{ message }}</UiFieldError>
          <UiDialogFooter><UiButton :disabled="busy" type="submit">Guardar periodo</UiButton></UiDialogFooter>
        </form>
        <form v-else-if="modal === 'form'" class="space-y-4" @submit.prevent="send('form', form)">
          <UiField><UiFieldLabel for="form-title">Nombre del formulario</UiFieldLabel><UiInput id="form-title" v-model="form.title" maxlength="150" required /></UiField>
          <div v-for="(q, i) in form.questions" :key="i" class="grid grid-cols-[1fr_5rem_auto] items-end gap-2 rounded-lg border p-3">
            <UiField><UiFieldLabel :for="'comp-' + i">Competencia {{ i + 1 }}</UiFieldLabel><UiInput :id="'comp-' + i" v-model="q.competency" required maxlength="100" /></UiField>
            <UiField><UiFieldLabel :for="'weight-' + i">Peso</UiFieldLabel><UiInput :id="'weight-' + i" v-model="q.weight" type="number" min="1" max="100" required /></UiField>
            <UiButton type="button" variant="ghost" @click="form.questions.splice(i, 1)">Quitar</UiButton>
            <UiTextarea v-model="q.prompt" class="col-span-3" aria-label="Pregunta" placeholder="Pregunta o criterio" required maxlength="500" />
          </div>
          <div class="flex flex-wrap gap-2">
            <UiButton type="button" variant="outline" @click="form.questions.push({ competency: '', prompt: '', weight: 1 })">Agregar pregunta</UiButton>
            <UiSelect model-value="" @update:model-value="v => { if (bank[Number(v)]) form.questions.push({ ...bank[Number(v)]! }) }">
              <UiSelectTrigger><UiSelectValue placeholder="Reutilizar pregunta" /></UiSelectTrigger>
              <UiSelectContent><UiSelectItem v-for="(q, i) in bank" :key="i" :value="String(i)" class="max-w-sm whitespace-normal">{{ q.competency }} · {{ q.prompt }}</UiSelectItem></UiSelectContent>
            </UiSelect>
          </div>
          <UiFieldError v-if="message">{{ message }}</UiFieldError>
          <UiDialogFooter><UiButton type="submit" :disabled="busy || !form.questions.length">Guardar formulario</UiButton></UiDialogFooter>
        </form>
        <form v-else-if="answering" class="space-y-4" @submit.prevent="send('answer', { id: answering.id, scores: scores.map(Number), comment })">
          <p v-if="answering.objective" class="rounded-lg bg-muted p-3 text-sm">Objetivo · {{ answering.objective }}</p>
          <div v-for="(q, i) in byForm(answering.formId)?.questions" :key="i" class="space-y-2 border-b pb-3">
            <strong>{{ q.competency }}</strong><p class="text-sm">{{ q.prompt }}</p>
            <UiRadioGroup v-model="scores[i]" required :aria-label="q.prompt" class="flex flex-wrap gap-4">
              <label v-for="n in 5" :key="n" class="flex items-center gap-2"><UiRadioGroupItem :value="String(n)" />{{ n * 20 }}%</label>
            </UiRadioGroup>
          </div>
          <UiField><UiFieldLabel for="comment">Observaciones</UiFieldLabel><UiTextarea id="comment" v-model="comment" maxlength="2000" /></UiField>
          <UiFieldError v-if="message">{{ message }}</UiFieldError>
          <UiDialogFooter><UiButton type="submit" :disabled="busy || scores.includes('')">Enviar evaluación</UiButton></UiDialogFooter>
        </form>
      </UiDialogScrollContent>
    </UiDialog>
    <UiAlertDialog :open="!!remove" @update:open="v => { if (!v && !busy) { remove = undefined; message = '' } }">
      <UiAlertDialogContent>
        <UiAlertDialogHeader><UiAlertDialogTitle>¿Retirar evaluación?</UiAlertDialogTitle>
          <UiAlertDialogDescription>{{ remove?.employee.fullName }} dejará de estar asignado a este periodo. Podrás volver a asignarlo. El superior del contrato se conserva.</UiAlertDialogDescription>
        </UiAlertDialogHeader>
        <UiFieldError v-if="message">{{ message }}</UiFieldError>
        <UiAlertDialogFooter><UiAlertDialogCancel :disabled="busy">Cancelar</UiAlertDialogCancel><UiButton variant="destructive" :disabled="busy" @click="send('remove', { id: remove?.id })">Retirar</UiButton></UiAlertDialogFooter>
      </UiAlertDialogContent>
    </UiAlertDialog>
    <UiSheet :open="!!details" @update:open="v => { if (!v && !busy) { details = undefined; message = '' } }">
      <UiSheetContent v-if="details" class="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
        <UiSheetHeader class="border-b pr-10">
          <UiSheetTitle>{{ details.employee.fullName }}</UiSheetTitle>
          <UiSheetDescription>{{ details.employee.dni }} · {{ details.branch }} / {{ details.area }} / {{ details.position }}</UiSheetDescription>
        </UiSheetHeader>
        <div class="min-h-0 space-y-4 overflow-y-auto p-5 wrap-anywhere">
          <strong>{{ period?.title }} · {{ byForm(details.formId)?.title }}</strong>
          <p>Asignada el {{ limaTime(details.assignedAt) }} · {{ progress(details) }}</p>
          <p v-if="details.objective">Objetivo · {{ details.objective }}</p>
          <div v-for="a in details.upward" :key="a.employeeId" class="rounded-lg bg-muted p-3">
            <strong>{{ a.employee.fullName }}</strong> · {{ a.sentAt ? limaTime(a.sentAt) : 'Pendiente' }}
            <p>{{ a.comment }}</p>
          </div>
          <div v-if="details.selfWeight" class="rounded-lg bg-muted p-3">
            <strong>Autoevaluación ({{ details.selfWeight }}%)</strong> · {{ details.selfAt ? limaTime(details.selfAt) : 'Pendiente' }}
            <p>{{ details.selfComment }}</p>
          </div>
          <div v-if="details.supervisor" class="rounded-lg bg-muted p-3">
            <strong>{{ details.supervisor.fullName }} ({{ 100 - details.selfWeight }}%)</strong> · {{ details.managerAt ? limaTime(details.managerAt) : 'Pendiente' }}
            <p>{{ details.managerComment }}</p>
          </div>
          <template v-if="details.result">
            <h3 class="font-semibold">Resultado · {{ details.result.score }}%</h3>
            <div class="flex flex-wrap gap-2"><UiBadge v-for="c in details.result.competencies" :key="c.name" variant="secondary">{{ c.name }} · {{ c.score }}%</UiBadge></div>
          </template>
          <details>
            <summary class="cursor-pointer font-medium">Respuestas por pregunta</summary>
            <div v-for="(q, i) in byForm(details.formId)?.questions" :key="i" class="border-b py-2">
              <p>{{ q.competency }} · {{ q.prompt }}</p>
              <p class="text-muted-foreground">Peso {{ q.weight }} · Autoevaluación {{ percent(details.selfScores[i]) }} · Superior {{ percent(details.managerScores[i]) }} · Total {{ details.result ? details.result.values[i] + '%' : '—' }}</p><p v-for="a in details.upward" :key="a.employeeId">{{ a.employee.fullName }} · {{ percent(a.scores[i]) }}</p>
            </div>
          </details>
          <div v-if="history.length" class="space-y-1">
            <strong>Comparación entre periodos</strong>
            <p v-for="h in history" :key="h.title">{{ h.title }} · {{ h.form }} · {{ h.score }}%</p>
          </div>
          <form v-if="details.result" class="space-y-4 border-t pt-4" @submit.prevent="send('follow', { ...follow, id: details.id, version: details.version })">
            <UiField><UiFieldLabel for="feedback">Retroalimentación</UiFieldLabel><UiTextarea id="feedback" v-model="follow.feedback" maxlength="2000" /></UiField>
            <UiField><UiFieldLabel for="plan">Plan de mejora</UiFieldLabel><UiTextarea id="plan" v-model="follow.plan" placeholder="Compromisos y acciones de mejora" maxlength="2000" /></UiField>
            <template v-if="follow.plan.trim()">
              <UiField><UiFieldLabel for="deadline">Fecha límite</UiFieldLabel><UiInput id="deadline" v-model="follow.deadline" type="date" required /></UiField>
              <label class="flex items-center gap-2"><UiCheckbox v-model="follow.resolved" /> Plan cumplido</label>
            </template>
            <UiField v-if="!details.continuity"><UiFieldLabel>Continuidad laboral</UiFieldLabel><UiSelect v-model="follow.continuity"><UiSelectTrigger><UiSelectValue placeholder="Pendiente de decisión" /></UiSelectTrigger><UiSelectContent><UiSelectItem value="CONTINUA">Continúa</UiSelectItem><UiSelectItem value="NO_CONTINUA">No continúa</UiSelectItem></UiSelectContent></UiSelect></UiField>
            <strong v-else>Decisión · {{ details.continuity === 'CONTINUA' ? 'Continúa' : 'No continúa' }}</strong>
            <p v-if="details.reviewedAt">Revisada por {{ details.reviewedBy }} el {{ limaTime(details.reviewedAt) }} · {{ details.decision }}</p>
            <UiField v-else>
              <UiFieldLabel for="decision">Observaciones de gerencia (opcional)</UiFieldLabel>
              <UiTextarea id="decision" v-model="follow.decision" maxlength="1000" />
              <UiFieldDescription>Al registrar la decisión se valida el resultado y se comparte la nota, la retroalimentación y el plan con el trabajador. La decisión queda registrada de forma definitiva.</UiFieldDescription>
            </UiField>
            <UiFieldError v-if="message">{{ message }}</UiFieldError>
            <UiButton type="submit" :disabled="busy">{{ follow.continuity && !details.continuity ? 'Validar y compartir resultado' : 'Guardar seguimiento' }}</UiButton>
          </form>
        </div>
      </UiSheetContent>
    </UiSheet>
  </div>
</template>
