<script setup lang="ts">
import { toast } from 'vue-sonner'
import { PlusIcon } from '@lucide/vue'
import { attemptState, examSummary, examType } from '#shared/utils/exams'
import { levelNames, outline } from '#shared/utils/courses'
import { limaTime } from '#shared/utils/interviews'

const emit = defineEmits<{ changed: [], back: [] }>()
const props = defineProps<{ companyId: string, mode: 'new' | 'bank' | 'list' | 'results' | 'edit', examId?: string, course: {
  id: string, category: string, status: string,
  nodes: { id: string, title: string, kind: string, position: number, parentId: string | null }[],
  enrollments: { employeeId: string, employee: { fullName: string } }[],
} }>()
const { token } = useAuth()
const headers = { authorization: 'Bearer ' + token.value }
const endpoint = `/api/rrhh/capacitaciones/courses/${props.companyId}/exams` as const
const courseId = props.course.id
const { data, error, refresh } = useFetch(endpoint, { headers, query: { courseId }, server: false })
type Exam = NonNullable<typeof data.value>['exams'][number]
type Attempt = Exam['attempts'][number]
const enrolled = computed(() => new Set(props.course.enrollments.map(e => e.employeeId)))
const visibleExams = computed(() => data.value?.exams.filter(e => props.examId === e.id))
const scopes = computed(() => outline(props.course.nodes).map(r => r.item).filter(n => ['MODULO', 'SESION'].includes(n.kind)))
function scope(id: string | null) {
  const node = scopes.value.find(n => n.id === id)
  return node ? levelNames[node.kind] + ' · ' + node.title : 'Curso completo'
}
const view = ref('list')
const activeId = ref('')
const current = computed(() => data.value?.exams.find(e => e.id === activeId.value))
const busy = ref(false)
const message = ref('')
const filter = ref('')
const bank = computed(() => data.value?.bank.filter(q => (q.category + ' ' + q.prompt).toLowerCase().includes(filter.value.trim().toLowerCase())))
const modal = ref('')
const confirm = ref<{ title: string, detail: string, action: string, id: string, attemptId?: string }>()
const question = reactive({ prompt: '', category: props.course.category, correct: '0', options: ['', '', '', ''], kind: 'choice' })
const choices = computed(() => question.kind === 'text' ? [] : question.kind === 'bool' ? ['Verdadero', 'Falso'] : question.options)
const form = reactive({ required: true, title: '', minutes: 30, minimum: 70, tries: 1, nodeId: 'all' })
const weights = ref<Record<string, number>>({})
const total = computed(() => Object.values(weights.value).reduce((s, n) => s + Number(n), 0))
const attempt = ref<Attempt>()
const marks = ref<(number | string)[]>([])
function show(page: string, exam?: Exam) {
  activeId.value = exam?.id ?? ''
  message.value = ''
  view.value = page
  filter.value = ''
  if (page === 'edit') {
    Object.assign(form, { required: exam?.required ?? true, title: exam?.title ?? '', minutes: exam?.minutes ?? 30, minimum: exam?.minimum ?? 70, tries: exam?.tries ?? 1, nodeId: exam?.nodeId ?? 'all' })
    weights.value = Object.fromEntries(exam?.items.map(i => [i.questionId, i.weight]) ?? [])
  }
}
function review(a: Attempt) {
  attempt.value = a
  marks.value = a.marks.map(mark => mark === -1 ? '' : mark)
  message.value = ''
  modal.value = 'review'
}
function canRetake(e: Exam, a: Attempt) {
  const history = e.attempts.filter(t => t.employeeId === a.employeeId)
  return history[0]?.id === a.id && history.length >= e.tries + history.filter(t => t.retake).length
    && ['Vencido', 'Desaprobado'].includes(attemptState(a, e.minimum))
}
async function send(action: string, fields: object) {
  if (busy.value) return
  busy.value = true
  message.value = ''
  try {
    const result = await $fetch(endpoint, { method: 'POST', headers, body: { ...fields, courseId, action } })
    modal.value = ''
    confirm.value = undefined
    await refresh()
    emit('changed')
    if (action === 'save' || action === 'delete') emit('back')
    if (action === 'question') {
      filter.value = ''
      if (result.questionId && view.value === 'edit') weights.value[result.questionId] = 1
    }
    toast.success('Cambios guardados')
  }
  catch (e) {
    message.value = (e as { data?: { message?: string } }).data?.message ?? 'No se pudo guardar.'
  }
  finally { busy.value = false }
}
function save() {
  const items = Object.entries(weights.value).map(([questionId, weight]) => ({ questionId, weight }))
  send('save', { ...form, nodeId: form.nodeId === 'all' ? null : form.nodeId, id: activeId.value, items })
}
function newQuestion() {
  Object.assign(question, { prompt: '', correct: '0', options: ['', '', '', ''], kind: 'choice' })
  message.value = ''
  modal.value = 'question'
}
let initialized = false
watch(data, (value) => {
  if (!value || initialized) return
  initialized = true
  const exam = value.exams.find(e => e.id === props.examId)
  if (props.mode === 'bank') show('bank')
  else if (props.mode === 'new') show('edit')
  else if (exam && props.mode === 'edit' && !exam.enabled && !exam.attempts.length) show('edit', exam)
  else if (exam && props.mode === 'results') show('results', exam)
}, { immediate: true })
const attempts = computed(() => {
  const pending = (a: Attempt) => Number(!!a.submittedAt && a.score === null)
  return [...(current.value?.attempts ?? [])].sort((a, b) => pending(b) - pending(a))
})
</script>

<template>
  <div class="min-w-0 space-y-4">
    <div v-if="error">No se pudieron cargar las evaluaciones. <UiButton variant="outline" @click="refresh()">Reintentar</UiButton></div>
    <UiSkeleton v-else-if="!data" class="h-40" />
    <template v-else>
      <h3 v-if="view === 'results'" class="font-semibold wrap-anywhere">{{ current?.title }}</h3>
      <UiButton v-if="view === 'edit'" variant="outline" :disabled="busy" @click="emit('back')">Cancelar</UiButton>
      <UiFieldError v-if="message && !modal && !confirm">{{ message }}</UiFieldError>
      <template v-if="view === 'list'">
        <p v-if="!visibleExams?.length">Evaluación no disponible.</p>
        <UiCard v-for="e in visibleExams" :key="e.id" class="gap-3 p-4">
          <div class="flex flex-wrap items-center gap-2">
            <strong class="wrap-anywhere">{{ e.title }}</strong>
            <UiBadge :variant="e.enabled ? 'default' : 'secondary'">{{ e.enabled ? course.status === 'PUBLICADO' ? 'Activa' : 'Curso sin publicar' : 'Inactiva' }}</UiBadge>
          </div>
          <p class="text-sm text-muted-foreground">{{ scope(e.nodeId) }} · {{ e.required ? 'Obligatoria' : 'Opcional' }} · {{ e.items.length }} preguntas · {{ e.minutes }} min · Intentos permitidos {{ e.tries }} · Mínimo {{ e.minimum }}/100</p>
          <TrainingExamSummary :stats="examSummary(enrolled, e.minimum, e.attempts)" :enabled="e.enabled" />
          <div class="flex flex-wrap gap-2">
            <UiButton size="sm" @click="show('results', e)">Ver resultados</UiButton>
            <UiButton size="sm" variant="outline" @click="confirm = { action: 'toggle', id: e.id, title: e.enabled ? 'Desactivar evaluación' : 'Activar evaluación', detail: e.enabled ? 'Se bloquearán los nuevos intentos. Los iniciados podrán terminarse.' : 'Estará disponible para los trabajadores asignados cuando el curso esté publicado. Desde el primer intento ya no se podrá editar.' }">{{ e.enabled ? 'Desactivar' : 'Activar' }}</UiButton>
            <template v-if="!e.enabled && !e.attempts.length">
              <UiButton size="sm" variant="outline" @click="show('edit', e)">Editar evaluación</UiButton>
              <UiButton size="sm" variant="ghost" @click="confirm = { action: 'delete', id: e.id, title: 'Eliminar evaluación', detail: e.title }">Eliminar evaluación</UiButton>
            </template>
          </div>
        </UiCard>
      </template>
      <form v-else-if="view === 'edit' || view === 'bank'" class="space-y-4" @submit.prevent="view === 'edit' && save()">
        <UiCard v-if="view === 'edit'" class="grid gap-4 p-4 sm:grid-cols-6">
          <UiField class="sm:col-span-3"><UiFieldLabel for="exam-title">Título</UiFieldLabel><UiInput id="exam-title" v-model="form.title" required maxlength="180" /></UiField>
          <UiField class="min-w-0 sm:col-span-3"><UiFieldLabel for="exam-scope">Evaluar</UiFieldLabel>
            <UiSelect v-model="form.nodeId"><UiSelectTrigger id="exam-scope" class="w-full"><UiSelectValue /></UiSelectTrigger>
              <UiSelectContent><UiSelectItem value="all">Curso completo</UiSelectItem><UiSelectItem v-for="n in scopes" :key="n.id" :value="n.id">{{ scope(n.id) }}</UiSelectItem></UiSelectContent>
            </UiSelect>
          </UiField>
          <UiField class="sm:col-span-2"><UiFieldLabel for="minutes">Tiempo (min)</UiFieldLabel><UiInput id="minutes" v-model="form.minutes" type="number" required min="1" max="1440" /></UiField>
          <UiField class="sm:col-span-2"><UiFieldLabel for="tries">Intentos</UiFieldLabel><UiInput id="tries" v-model="form.tries" type="number" required min="1" max="100" /></UiField>
          <label class="flex items-center gap-2 text-sm sm:col-span-6 sm:row-start-3"><UiCheckbox v-model="form.required" /> Obligatoria para completar el curso</label>
          <UiField class="sm:col-span-2"><UiFieldLabel for="minimum">Nota mínima sobre 100</UiFieldLabel><UiInput id="minimum" v-model="form.minimum" type="number" required min="1" max="100" /></UiField>
        </UiCard>
        <div class="flex flex-wrap gap-2">
          <UiInput v-model="filter" class="min-w-40 flex-1" placeholder="Buscar por pregunta o categoría" aria-label="Buscar pregunta" />
          <UiButton type="button" variant="outline" @click="newQuestion"><PlusIcon /> Nueva pregunta</UiButton>
        </div>
        <p v-if="view === 'edit'" class="text-sm text-muted-foreground">Selecciona las preguntas. Una con peso 2 vale el doble que una con peso 1.</p>
        <p v-if="!bank?.length" class="text-sm">Sin preguntas para mostrar.</p>
        <div v-for="q in bank" :key="q.id" class="flex flex-wrap items-center gap-3 border-b pb-3 text-sm">
          <UiCheckbox v-if="view === 'edit'" :model-value="q.id in weights" :aria-label="q.prompt" @update:model-value="v => { if (v) weights[q.id] = 1; else delete weights[q.id] }" />
          <div class="min-w-36 flex-1 wrap-anywhere">
            <UiBadge variant="secondary">{{ q.category }}</UiBadge> {{ examType(q.options) }}
            <p class="mt-1 font-medium">{{ q.prompt }}</p>
            <p class="text-muted-foreground">{{ q.correct === null ? 'Calificación manual' : 'Respuesta correcta · ' + q.options[q.correct] }}</p>
          </div>
          <label v-if="view === 'edit' && q.id in weights" class="flex items-center gap-2">Peso <UiInput v-model="weights[q.id]" class="w-20" type="number" min="1" max="100" required /> {{ total ? Math.round(100 * weights[q.id]! / total) : 0 }}%</label>
          <UiButton v-if="view === 'bank' && !q._count.items" type="button" variant="ghost" @click="confirm = { action: 'removeQuestion', id: q.id, title: 'Eliminar pregunta', detail: q.prompt }">Eliminar</UiButton>
        </div>
        <div v-if="view === 'edit'" class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-sm">{{ Object.keys(weights).length }} preguntas seleccionadas</span>
          <UiButton type="submit" :disabled="busy || !total">Guardar evaluación</UiButton>
        </div>
      </form>
      <template v-else-if="current">
        <p class="text-sm text-muted-foreground">{{ scope(current.nodeId) }} · Nota mínima {{ current.minimum }}/100</p>
        <TrainingExamSummary :stats="examSummary(enrolled, current.minimum, current.attempts)" :enabled="current.enabled" />
        <div v-for="a in attempts" :key="a.id" class="flex flex-wrap items-center gap-3 border-b pb-3 text-sm">
          <div class="mr-auto"><strong>{{ a.employee.fullName }}</strong><p>Intento {{ a.number }} · {{ limaTime(a.startedAt) }}</p></div>
          <UiBadge variant="secondary">{{ attemptState(a, current.minimum) }}</UiBadge>
          <strong v-if="a.score !== null">{{ a.score }}/100</strong>
          <UiButton v-if="a.submittedAt" size="sm" variant="outline" @click="review(a)">{{ a.score === null ? 'Calificar' : 'Ver respuestas' }}</UiButton>
          <UiButton v-if="canRetake(current, a)" size="sm" variant="outline" @click="confirm = { action: 'retake', id: current.id, attemptId: a.id, title: 'Habilitar otro intento', detail: a.employee.fullName }">Reevaluar</UiButton>
          <span v-if="a.retake">Reevaluación autorizada</span>
        </div>
        <div v-for="en in course.enrollments.filter(en => !current?.attempts.some(a => a.employeeId === en.employeeId))" :key="en.employeeId" class="flex justify-between border-b pb-3 text-sm">
          {{ en.employee.fullName }} <UiBadge variant="outline">Sin iniciar</UiBadge>
        </div>
        <p v-if="!current.attempts.length && !course.enrollments.length">Este curso todavía no tiene trabajadores asignados.</p>
      </template>
    </template>
    <UiDialog :open="!!modal" @update:open="v => { if (!v && !busy) { modal = ''; message = '' } }">
      <UiDialogScrollContent class="min-w-0 grid-cols-1 p-4">
        <UiDialogHeader class="pr-8">
          <UiDialogTitle>{{ modal === 'question' ? 'Nueva pregunta' : attempt?.employee.fullName }}</UiDialogTitle>
          <UiDialogDescription>{{ modal === 'question' ? 'Podrás reutilizarla en otros cursos de la empresa.' : current?.title }}</UiDialogDescription>
        </UiDialogHeader>
        <form v-if="modal === 'question'" class="space-y-4" @submit.prevent="send('question', { ...question, options: choices, correct: Number(question.correct) })">
          <UiField><UiFieldLabel for="category">Categoría</UiFieldLabel><UiInput id="category" v-model="question.category" required maxlength="80" /></UiField>
          <UiField><UiFieldLabel for="kind">Tipo</UiFieldLabel>
            <UiSelect v-model="question.kind" @update:model-value="question.correct = '0'">
              <UiSelectTrigger id="kind" class="w-full"><UiSelectValue /></UiSelectTrigger>
              <UiSelectContent><UiSelectItem value="choice">Alternativas</UiSelectItem><UiSelectItem value="bool">Verdadero / falso</UiSelectItem><UiSelectItem value="text">Desarrollo</UiSelectItem></UiSelectContent>
            </UiSelect>
          </UiField>
          <UiField><UiFieldLabel for="prompt">Pregunta</UiFieldLabel><UiTextarea id="prompt" v-model="question.prompt" required maxlength="2000" /></UiField>
          <UiField v-if="choices.length">
            <UiFieldLabel>Marca la respuesta correcta</UiFieldLabel>
            <UiRadioGroup v-model="question.correct">
              <div v-for="(option, i) in choices" :key="i" class="flex items-center gap-2">
                <UiRadioGroupItem :value="String(i)" :aria-label="'Correcta ' + (i + 1)" />
                <UiInput v-if="question.kind === 'choice'" v-model="question.options[i]" required maxlength="500" :placeholder="'Alternativa ' + (i + 1)" />
                <span v-else>{{ option }}</span>
              </div>
            </UiRadioGroup>
            <div v-if="question.kind === 'choice'" class="flex gap-2">
              <UiButton type="button" variant="outline" size="sm" :disabled="choices.length >= 8" @click="question.options.push('')">Agregar opción</UiButton>
              <UiButton type="button" variant="ghost" size="sm" :disabled="choices.length <= 2" @click="question.options.pop(); if (Number(question.correct) >= choices.length) question.correct = '0'">Quitar última</UiButton>
            </div>
          </UiField>
          <UiFieldError v-if="message">{{ message }}</UiFieldError>
          <UiDialogFooter><UiButton type="submit" :disabled="busy">{{ view === 'edit' ? 'Guardar y agregar al examen' : 'Guardar pregunta' }}</UiButton></UiDialogFooter>
        </form>
        <form v-else-if="attempt && current" class="space-y-4" @submit.prevent="send('grade', { id: activeId, attemptId: attempt.id, marks: marks.map(Number) })">
          <div v-for="({ question: q, weight }, i) in current.items" :key="q.id" class="space-y-2 wrap-anywhere text-sm">
            <strong>{{ i + 1 }}. {{ q.prompt }} · Peso {{ weight }}</strong>
            <p class="whitespace-pre-wrap">{{ !attempt.answers[i] ? 'Sin responder' : q.options.length ? q.options[Number(attempt.answers[i])] : attempt.answers[i] }}</p>
            <p v-if="q.correct !== null">Respuesta correcta · {{ q.options[q.correct] }}</p>
            <UiField v-if="attempt.marks[i] === -1">
              <UiFieldLabel :for="'mark-' + i">Puntaje de 0 a 100</UiFieldLabel>
              <UiInput :id="'mark-' + i" v-model="marks[i]" required type="number" min="0" max="100" />
            </UiField>
            <UiBadge v-else variant="outline">{{ attempt.marks[i] }}/100</UiBadge>
          </div>
          <UiFieldError v-if="message">{{ message }}</UiFieldError>
          <UiDialogFooter v-if="attempt.score === null"><UiButton type="submit" :disabled="busy">Guardar calificación</UiButton></UiDialogFooter>
        </form>
      </UiDialogScrollContent>
    </UiDialog>
    <UiAlertDialog :open="!!confirm" @update:open="v => { if (!v && !busy) { confirm = undefined; message = '' } }">
      <UiAlertDialogContent v-if="confirm" class="max-h-[94dvh] grid-cols-1 overflow-y-auto">
        <UiAlertDialogHeader>
          <UiAlertDialogTitle>{{ confirm.title }}</UiAlertDialogTitle>
          <UiAlertDialogDescription class="wrap-anywhere">{{ confirm.detail }}</UiAlertDialogDescription>
        </UiAlertDialogHeader>
        <UiFieldError v-if="message">{{ message }}</UiFieldError>
        <UiAlertDialogFooter>
          <UiAlertDialogCancel :disabled="busy">Cancelar</UiAlertDialogCancel>
          <UiButton :disabled="busy" :variant="['delete', 'removeQuestion'].includes(confirm.action) ? 'destructive' : 'default'" @click="send(confirm.action, confirm)">Confirmar</UiButton>
        </UiAlertDialogFooter>
      </UiAlertDialogContent>
    </UiAlertDialog>
  </div>
</template>
