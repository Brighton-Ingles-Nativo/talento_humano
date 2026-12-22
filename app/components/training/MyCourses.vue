<script setup lang="ts">
import { useEventListener, useIntervalFn } from '@vueuse/core'
import { toast } from 'vue-sonner'
import { outline, extension } from '#shared/utils/courses'
import { attemptState } from '#shared/utils/exams'
import { learningSummary } from '#shared/utils/learning'
import { limaTime } from '#shared/utils/interviews'

const props = defineProps<{ companyId: string }>()
defineEmits<{ material: [file: { id: string, name: string, size: number }, show: boolean] }>()
const { token } = useAuth()
const headers = { authorization: 'Bearer ' + token.value }
const url = `/api/rrhh/capacitaciones/courses/${props.companyId}` as const
const { data, refresh, error } = useFetch(`${url}/mine` as const, { headers, server: false })
const selected = ref('')
const cards = computed(() => data.value?.map(en => {
  const units = en.course.nodes.filter(n => n.kind === 'LECCION')
  const progress = learningSummary(units.map(n => n.progress[0]?.completedAt), en.course.exams)
  return { ...en, progress, total: units.length }
}) ?? [])
const course = computed(() => data.value?.find(c => c.course.id === selected.value)?.course)
const lessons = computed(() => outline(course.value?.nodes ?? []).filter(r => r.item.kind === 'LECCION').map(r => r.item))
const lesson = ref('')
const summary = computed(() => learningSummary(lessons.value.map(l => l.progress[0]?.completedAt), course.value?.exams ?? []))
const current = computed(() => lessons.value.find(n => n.id === lesson.value))
const quiz = ref<{ id: string, title: string, attemptId: string, expiresAt: string, questions: { prompt: string, options: string[], weight: number }[] }>()
const answers = ref<string[]>([])
const busy = ref(false)
const message = ref('')
const remaining = ref(0)
const lastEvent = ref(0)
let sending: Promise<unknown> = Promise.resolve()
function track(action: string, nodeId = lesson.value) {
  const body = { courseId: selected.value, nodeId, attemptId: quiz.value?.attemptId, action }
  sending = sending.catch(() => {}).then(() => $fetch(`${url}/progress` as const, { method: 'POST', headers, body }))
  return sending
}
function activity() {
  if ((!lesson.value && !quiz.value) || document.hidden || !document.hasFocus() || busy.value) return
  const now = Date.now()
  if (now - lastEvent.value < 5000) return
  lastEvent.value = now
  track('activity').catch(() => { message.value = 'No se pudo registrar la actividad. Revisa la conexión.' })
}
defineExpose({ activity })
if (import.meta.client) {
  for (const event of ['pointerdown', 'keydown', 'scroll'] as const) useEventListener(document, event, activity, { capture: true, passive: true })
  useEventListener(document, 'visibilitychange', () => {
    if (!document.hidden && (lesson.value || quiz.value)) {
      lastEvent.value = Date.now()
      track('resume').catch(() => { message.value = 'No se pudo reanudar la actividad.' })
    }
  })
}
async function run(fn: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  message.value = ''
  try { await fn() }
  catch (e) { message.value = (e as { data?: { message?: string } }).data?.message ?? 'No se pudo guardar. Inténtalo de nuevo.' }
  finally { busy.value = false }
}
function openLesson(id: string) {
  run(async () => {
    await track('open', id)
    lastEvent.value = Date.now()
    lesson.value = id
  })
}
function closeLesson(complete: boolean) {
  run(async () => {
    await track(complete ? 'complete' : 'activity')
    lesson.value = ''
    await refresh()
  })
}
function start(id: string, title: string) {
  run(async () => {
    const result = await $fetch(`${url}/attempts` as const, { method: 'POST', headers, body: { action: 'start', examId: id } })
    if (!('questions' in result)) return
    quiz.value = { ...result, id, title }
    remaining.value = Math.ceil((Date.parse(result.expiresAt) - Date.now()) / 1000)
    answers.value = result.questions.map(() => '')
    lastEvent.value = Date.now()
    await track('open')
  })
}
useIntervalFn(() => {
  if (!quiz.value || busy.value) return
  remaining.value = Math.ceil((Date.parse(quiz.value.expiresAt) - Date.now()) / 1000)
  if (remaining.value <= 0) {
    quiz.value = undefined
    message.value = 'El tiempo terminó. El intento quedó vencido.'
    refresh()
  }
}, 1000)
function submit() {
  run(async () => {
    if (!quiz.value) return
    await sending.catch(() => {})
    const result = await $fetch(`${url}/attempts` as const, {
      method: 'POST', headers, body: { action: 'submit', examId: quiz.value.id, attemptId: quiz.value.attemptId, answers: answers.value },
    })
    if ('score' in result) toast.success(result.score === null ? 'Entrega pendiente de calificación' : 'Nota obtenida · ' + result.score + '/100')
    quiz.value = undefined
    await refresh()
  })
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center gap-3">
      <UiButton v-if="course && !quiz" variant="outline" :disabled="busy" @click="lesson ? closeLesson(false) : selected = ''">{{ lesson ? 'Volver al temario' : 'Mis cursos' }}</UiButton>
      <h2 class="text-xl font-semibold">{{ quiz?.title ?? course?.title ?? 'Mis cursos' }}</h2>
    </div>
    <p v-if="message" role="alert" class="text-sm text-destructive">{{ message }}</p>
    <UiButton v-if="error" variant="outline" @click="refresh()">Reintentar carga</UiButton>
    <UiSkeleton v-else-if="!data" class="h-40" />
    <template v-else-if="!course">
      <UiEmpty v-if="!data.length" class="border"><UiEmptyTitle>No tienes cursos publicados asignados</UiEmptyTitle></UiEmpty>
      <div v-else class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <UiCard v-for="en in cards" :key="en.course.id" class="min-w-0 gap-4 p-5">
          <div class="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
            {{ en.course.category }}
            <UiBadge :variant="en.progress.finished ? 'default' : 'secondary'">{{ en.progress.finished ? 'Completado' : en.progress.percent === 100 ? 'Evaluación pendiente' : en.progress.done ? 'En progreso' : 'Por iniciar' }}</UiBadge>
          </div>
          <UiCardTitle class="text-lg wrap-anywhere">{{ en.course.title }}</UiCardTitle>
          <UiCardDescription>Asignado el {{ limaTime(en.assignedAt) }}</UiCardDescription>
          <div class="mt-auto space-y-2 text-sm">
            <div class="flex justify-between"><span>{{ en.progress.done }} de {{ en.total }} lecciones</span><strong>{{ en.progress.percent }}%</strong></div>
            <div class="h-2 overflow-hidden rounded-full bg-muted"><div class="h-full bg-primary" :style="{ width: en.progress.percent + '%' }" /></div>
            <p>{{ en.progress.missing }} evaluaciones por aprobar</p>
          </div>
          <UiButton @click="selected = en.course.id">{{ en.progress.finished ? 'Revisar curso' : 'Abrir curso' }}</UiButton>
        </UiCard>
      </div>
    </template>
    <form v-else-if="quiz" class="space-y-4" @submit.prevent="submit">
      <UiBadge class="sticky top-2 z-10">Tiempo restante · {{ Math.floor(remaining / 60) }}:{{ String(remaining % 60).padStart(2, '0') }}</UiBadge>
      <UiCard v-for="(q, i) in quiz.questions" :key="i" class="gap-3 p-4">
        <strong>{{ i + 1 }}. {{ q.prompt }} · Peso {{ q.weight }}</strong>
        <UiRadioGroup v-if="q.options.length" v-model="answers[i]" :aria-label="q.prompt">
          <label v-for="(o, n) in q.options" :key="n" class="flex items-center gap-2"><UiRadioGroupItem :value="String(n)" />{{ o }}</label>
        </UiRadioGroup>
        <UiTextarea v-else v-model="answers[i]" :aria-label="q.prompt" maxlength="5000" />
      </UiCard>
      <UiButton type="submit" :disabled="busy">Entregar evaluación</UiButton>
    </form>
    <UiCard v-else-if="current" class="gap-4 p-5">
      <strong>{{ current.title }}</strong>
      <p class="whitespace-pre-wrap wrap-anywhere">{{ current.content }}</p>
      <UiButton v-for="f in current.materials" :key="f.id" variant="outline" class="h-auto justify-start whitespace-normal wrap-anywhere" @click="$emit('material', f, ['pdf', 'mp4', 'webm'].includes(extension(f.name)))">{{ f.name }}</UiButton>
      <UiButton class="w-fit" :disabled="busy" @click="closeLesson(true)">{{ current.progress[0]?.completedAt ? 'Volver al temario' : 'Completar lección' }}</UiButton>
    </UiCard>
    <template v-else>
      <p>{{ course.description }}</p>
      <UiCard class="gap-2 p-4">
        <strong>Avance · {{ summary.percent }}% · {{ summary.done }}/{{ lessons.length }} lecciones completadas</strong>
        <p v-if="summary.finished">Curso completado el {{ limaTime(summary.finished) }}</p>
        <p v-if="summary.missing">Evaluaciones obligatorias por aprobar · {{ summary.missing }}</p>
        <p v-if="summary.average !== null">Promedio · {{ summary.average }}/100</p>
      </UiCard>
      <div v-for="{ item, depth } in outline(course.nodes)" :key="item.id" class="flex flex-wrap items-center gap-2" :style="{ paddingLeft: depth + 'rem' }">
        <span class="mr-auto" :class="{ 'font-semibold': item.kind !== 'LECCION' }">{{ item.title }}</span>
        <template v-if="item.kind === 'LECCION'">
          <UiBadge v-if="item.progress[0]?.completedAt" variant="secondary">Completada</UiBadge>
          <UiButton size="sm" variant="outline" :disabled="busy" @click="openLesson(item.id)">{{ item.progress[0] ? 'Revisar' : 'Abrir' }}</UiButton>
        </template>
      </div>
      <h3 v-if="course.exams.length" class="font-semibold">Evaluaciones</h3>
      <UiCard v-for="e in course.exams" :key="e.id" class="gap-2 p-4">
        <strong>{{ e.title }} · {{ e.required ? 'Obligatoria' : 'Opcional' }}</strong>
        <p class="text-sm">{{ e.minutes }} min · Mínimo {{ e.minimum }}/100 · Intentos usados {{ e.attempts.length }}/{{ e.tries + e.attempts.filter(a => a.retake).length }}</p>
        <p v-for="a in e.attempts" :key="a.number" class="text-sm">{{ limaTime(a.startedAt) }} · {{ attemptState(a, e.minimum) }} · {{ a.score ?? '—' }}</p>
        <UiButton v-if="e.attempts[0] && attemptState(e.attempts[0], e.minimum) === 'En curso'" class="w-fit" :disabled="busy" @click="start(e.id, e.title)">Reanudar intento</UiButton>
        <UiButton v-else-if="e.attempts.length < e.tries + e.attempts.filter(a => a.retake).length && !e.attempts.some(a => a.submittedAt && a.score === null)" class="w-fit" :disabled="busy" @click="start(e.id, e.title)">Iniciar evaluación</UiButton>
      </UiCard>
    </template>
  </div>
</template>
