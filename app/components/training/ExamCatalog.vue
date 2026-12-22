<script setup lang="ts">
import { LibraryIcon, PlusIcon, UsersIcon } from '@lucide/vue'
import { courseStates } from '#shared/utils/courses'

const props = defineProps<{ companyId: string }>()
const { token } = useAuth()
const route = useRoute()
const { remember } = useCourseSelection(props.companyId)
const { data, refresh, error } = useFetch(`/api/rrhh/capacitaciones/courses/${props.companyId}` as const, {
  headers: { authorization: 'Bearer ' + token.value }, server: false,
})
const search = ref('')
function normalize(value: string) {
  return value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}
const area = computed(() => data.value?.areas.find(a => a.id === route.query.area)?.id ?? 'all')
const courses = computed(() => data.value?.courses.filter(c => area.value === 'all' || c.areas.some(a => a.id === area.value)) ?? [])
const selected = computed(() => courses.value.find(c => c.id === route.query.curso))
const visible = computed(() => {
  const term = normalize(search.value)
  const list = selected.value ? [selected.value] : courses.value
  if (!term) return list
  return list.flatMap((c) => {
    if (normalize(c.title).includes(term)) return [c]
    const exams = c.exams.filter(e => normalize(e.title).includes(term))
    return exams.length ? [{ ...c, exams }] : []
  })
})
type Course = NonNullable<typeof data.value>['courses'][number]
type Exam = Course['exams'][number]
type Mode = 'new' | 'bank' | 'list' | 'results' | 'edit'
const panel = ref<{ courseId: string, mode: Mode, examId?: string }>()
const focused = computed(() => data.value?.courses.find(c => c.id === panel.value?.courseId))
const titles = { new: 'Nueva evaluación', bank: 'Banco de preguntas', list: 'Configuración', results: 'Resultados', edit: 'Editar evaluación' }
const stage = ref('all')
const exams = computed(() => visible.value.flatMap(c => c.exams))
function isActive(c: Course, exam: Exam) {
  return c.status === 'PUBLICADO' && exam.enabled
}
const groups = computed(() => {
  const active = visible.value.reduce((sum, c) => sum + c.exams.filter(e => isActive(c, e)).length, 0)
  return [
    { key: 'all', label: 'Todas', count: exams.value.length },
    { key: 'pending', label: 'Por calificar', count: exams.value.filter(e => e.stats.pending).length },
    { key: 'active', label: 'Activas', count: active },
    { key: 'inactive', label: 'Inactivas', count: exams.value.length - active },
  ]
})
const rows = computed(() => stage.value === 'all' ? visible.value : visible.value.map(c => ({
  ...c, exams: c.exams.filter(e => stage.value === 'pending' ? e.stats.pending : isActive(c, e) === (stage.value === 'active')),
})).filter(c => c.exams.length))
function open(c: Course, mode: Mode, examId?: string) {
  remember(c.id)
  panel.value = { courseId: c.id, mode, examId }
}
function filterBy(areaId = 'all', courseId = 'all') {
  return navigateTo({ path: route.path, query: {
    area: areaId === 'all' ? undefined : areaId,
    curso: courseId === 'all' ? undefined : courseId,
  } })
}
function reset() {
  search.value = ''
  stage.value = 'all'
  filterBy()
}
function changeArea(id: string) {
  const keep = id === 'all' || selected.value?.areas.some(a => a.id === id)
  return filterBy(id, keep ? selected.value?.id : undefined)
}
</script>

<template>
  <div class="min-w-0 space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-semibold tracking-tight">Evaluaciones académicas</h1>
      <UiButton v-if="data?.courses.length" variant="outline" @click="open(selected ?? data.courses[0]!, 'bank')"><LibraryIcon /> Banco de preguntas</UiButton>
    </div>
    <UiButton v-if="error" variant="outline" @click="refresh()">Reintentar carga</UiButton>
    <UiSkeleton v-else-if="!data" class="h-40" />
    <template v-else>
      <div class="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]">
        <div class="min-w-0 space-y-2">
          <UiLabel for="exam-search">Buscar por nombre</UiLabel>
          <UiInput id="exam-search" v-model="search" type="search" placeholder="Curso o evaluación" />
        </div>
        <div class="min-w-0 space-y-2">
          <UiLabel for="exam-area">Área</UiLabel>
          <UiSelect :model-value="area" @update:model-value="v => changeArea(String(v))">
            <UiSelectTrigger id="exam-area" class="w-full"><UiSelectValue /></UiSelectTrigger>
            <UiSelectContent>
              <UiSelectItem value="all">Todas las áreas</UiSelectItem>
              <UiSelectItem v-for="a in data.areas" :key="a.id" :value="a.id">{{ a.branch.name }} · {{ a.name }}</UiSelectItem>
            </UiSelectContent>
          </UiSelect>
        </div>
        <div class="min-w-0 space-y-2">
          <UiLabel for="exam-course">Curso</UiLabel>
          <UiSelect :model-value="selected?.id ?? 'all'" @update:model-value="v => filterBy(area, String(v))">
            <UiSelectTrigger id="exam-course" class="w-full"><UiSelectValue /></UiSelectTrigger>
            <UiSelectContent>
              <UiSelectItem value="all">Todos los cursos</UiSelectItem>
              <UiSelectItem v-for="c in courses" :key="c.id" :value="c.id">{{ c.title }}</UiSelectItem>
            </UiSelectContent>
          </UiSelect>
        </div>
        <UiButton variant="outline" :disabled="area === 'all' && !selected && !search && stage === 'all'" @click="reset">Mostrar todo</UiButton>
      </div>
      <UiTabs v-if="courses.length" v-model="stage">
        <UiTabsList class="h-auto max-w-full flex-wrap">
          <UiTabsTrigger v-for="g in groups" :key="g.key" :value="g.key" class="gap-2 py-2">
            {{ g.label }} <UiBadge :variant="g.key === 'pending' && g.count ? 'default' : 'secondary'">{{ g.count }}</UiBadge>
          </UiTabsTrigger>
        </UiTabsList>
      </UiTabs>
      <UiEmpty v-if="!courses.length" class="border">
        <UiEmptyTitle>{{ data.courses.length ? 'Sin cursos para esta área' : 'Primero crea un curso' }}</UiEmptyTitle>
        <UiButton as-child><NuxtLink to="/capacitacion/cursos">Ir al catálogo</NuxtLink></UiButton>
      </UiEmpty>
      <UiEmpty v-else-if="!rows.length" class="border">
        <UiEmptyTitle>Sin coincidencias</UiEmptyTitle>
        <UiButton variant="outline" @click="reset">Mostrar todo</UiButton>
      </UiEmpty>
      <UiCard v-for="c in rows" :key="c.id" class="min-w-0 gap-0 overflow-hidden py-0">
        <div class="flex flex-wrap items-center gap-3 bg-muted/40 p-4">
          <div class="mr-auto min-w-0 space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="font-semibold wrap-anywhere">{{ c.title }}</h2>
              <UiBadge variant="outline">{{ courseStates[c.status] }}</UiBadge>
            </div>
            <p class="text-sm text-muted-foreground wrap-anywhere">{{ c.areas.map(a => a.branch.name + ' · ' + a.name).join(', ') || 'Asignación individual' }}</p>
          </div>
          <span class="flex items-center gap-2 text-sm"><UsersIcon class="size-4" /> {{ c.enrollments.length }} inscritos</span>
          <UiButton size="sm" @click="open(c, 'new')"><PlusIcon /> Nueva evaluación</UiButton>
        </div>
        <p v-if="!c.exams.length" class="border-t p-4 text-sm text-muted-foreground">Este curso aún no tiene evaluaciones.</p>
        <div v-for="e in c.exams" :key="e.id" class="grid items-center gap-4 border-t p-4 text-sm sm:grid-cols-2 xl:grid-cols-[1.5fr_1fr_1fr_auto]">
          <div class="min-w-0 space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <strong class="wrap-anywhere">{{ e.title }}</strong>
              <UiBadge :variant="isActive(c,e) ? 'default' : 'secondary'">{{ !e.enabled ? 'Inactiva' : isActive(c,e) ? 'Activa' : 'Curso sin publicar' }}</UiBadge>
            </div>
            <p class="text-muted-foreground wrap-anywhere">{{ c.nodes.find(n => n.id === e.nodeId)?.title ?? 'Curso completo' }} · {{ e.required ? 'Obligatoria' : 'Opcional' }}</p>
            <p class="text-xs text-muted-foreground">{{ e._count.items }} preguntas · {{ e.minutes }} min · Mínimo {{ e.minimum }}/100</p>
          </div>
          <div class="space-y-1">
            <p class="font-medium">Participación</p>
            <template v-if="e.stats.total">
              <p>{{ e.stats.delivered }} de {{ e.stats.total }} entregaron</p>
              <div class="h-1.5 overflow-hidden rounded-full bg-muted"><div class="h-full bg-primary" :style="{ width: (100 * e.stats.delivered / e.stats.total) + '%' }" /></div>
              <p class="text-xs text-muted-foreground">{{ e.stats.untouched }} sin iniciar · {{ e.stats.ongoing }} en curso<span v-if="e.stats.expired"> · {{ e.stats.expired }} vencidos</span></p>
            </template>
            <p v-else class="text-muted-foreground">Sin inscritos</p>
          </div>
          <div class="space-y-1">
            <p class="font-medium">Resultados</p>
            <p v-if="e.stats.delivered">{{ e.stats.passed }} aprobados · {{ e.stats.failed }} desaprobados</p>
            <p v-else class="text-muted-foreground">Sin entregas</p>
            <UiBadge v-if="e.stats.pending" variant="secondary">{{ e.stats.pending }} por calificar</UiBadge>
          </div>
          <div class="flex flex-col items-start gap-1 xl:items-end">
            <div class="flex flex-wrap gap-2">
              <UiButton size="sm" variant="outline" @click="open(c, 'list', e.id)">Configurar</UiButton>
              <UiButton size="sm" :variant="e.stats.pending ? 'default' : 'outline'" @click="open(c, 'results', e.id)">{{ e.stats.pending ? 'Calificar' : 'Ver resultados' }}</UiButton>
            </div>
            <span v-if="e.stats.attempts" class="text-xs text-muted-foreground">Edición bloqueada por intentos</span>
            <span v-else-if="e.enabled" class="text-xs text-muted-foreground">Desactiva para editar</span>
            <UiButton v-else size="sm" variant="link" class="h-auto p-0" @click="open(c, 'edit', e.id)">Editar evaluación</UiButton>
          </div>
        </div>
      </UiCard>
      <UiSheet :open="!!panel" @update:open="v => { if (!v) panel = undefined }">
        <UiSheetContent v-if="panel && focused" class="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-3xl">
          <UiSheetHeader class="border-b pr-10">
            <UiSheetTitle>{{ titles[panel.mode] }}</UiSheetTitle>
            <UiSheetDescription>{{ panel.mode === 'bank' ? 'Preguntas reutilizables de la empresa' : focused.title }}</UiSheetDescription>
          </UiSheetHeader>
          <div class="min-h-0 overflow-y-auto p-4">
            <TrainingExams :key="focused.id" :company-id="companyId" :course="focused" :mode="panel.mode" :exam-id="panel.examId" @changed="refresh()" @back="panel = undefined" />
          </div>
        </UiSheetContent>
      </UiSheet>
    </template>
  </div>
</template>
