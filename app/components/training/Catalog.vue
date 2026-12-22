<script setup lang="ts">
import { ArrowLeftIcon, ArrowDownIcon, ArrowUpIcon, BookOpenIcon, PlusIcon, PencilIcon, Trash2Icon, PaperclipIcon, RefreshCwIcon, DownloadIcon, EyeIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'
import MyCourses from './MyCourses.vue'
import CourseStatus from './CourseStatus.vue'
import { childKinds, courseStates, extension, levelNames, maxMaterial, outline } from '#shared/utils/courses'

const props = defineProps<{ companyId: string, learning?: boolean }>()
const { token } = useAuth()
const headers = { authorization: 'Bearer ' + token.value }
const endpoint = `/api/rrhh/capacitaciones/courses/${props.companyId}` as const
const { data, refresh, error, status } = useFetch(endpoint, { headers, server: false, immediate: !props.learning })
type Course = NonNullable<typeof data.value>['courses'][number]
type Item = Course['nodes'][number]
type Material = Item['materials'][number]
const route = useRoute()
const { remember } = useCourseSelection(props.companyId)
const selected = computed(() => !props.learning && typeof route.query.curso === 'string' ? route.query.curso : '')
const course = computed(() => data.value?.courses.find(c => c.id === selected.value))
const workerAreas = computed(() => new Map(data.value?.workers.map(w => [w.id, w.areaId])))
function enrolled(c: Course) {
  return c.areas.length ? c.enrollments.filter(e => c.areas.some(a => a.id === workerAreas.value.get(e.employeeId))) : c.enrollments
}
const participants = computed(() => course.value ? enrolled(course.value) : [])
const eligible = computed(() => data.value?.workers.filter(w => !course.value?.areas.length || course.value.areas.some(a => a.id === w.areaId)) ?? [])
const draft = computed(() => course.value?.status === 'BORRADOR')
const outlineRows = computed(() => outline(course.value?.nodes ?? []))
const search = ref('')
const filter = ref('all')
const areaFilter = ref('all')
const matchingCourses = computed(() => data.value?.courses.filter(c => (areaFilter.value === 'all' || (c.areas.length ? c.areas.some(a => a.id === areaFilter.value) : areaFilter.value === 'manual'))
  && [c.title, c.category, audience(c)].some(s => s.toLowerCase().includes(search.value.trim().toLowerCase()))) ?? [])
const courses = computed(() => matchingCourses.value.filter(c => filter.value === 'all' || c.status === filter.value))
watch(course, c => { if (c) remember(c.id) }, { immediate: true })
const busy = ref(false)
const action = ref('')
const message = ref('')
const title = ref('')
const category = ref('')
const selectedAreas = ref<string[]>([])
const manual = computed(() => selectedAreas.value.includes('manual'))
function selectAreas(value: unknown) {
  if (!Array.isArray(value)) return
  selectedAreas.value = value.includes('manual') && !manual.value ? ['manual'] : value.filter(id => id !== 'manual')
}
function audience(c: Course) {
  return c.areas.length ? c.areas.map(a => a.branch.name + ' · ' + a.name).join(', ') : 'Asignación individual'
}
const matches = computed(() => data.value?.workers.filter(w => selectedAreas.value.includes(w.areaId)).length ?? 0)
const content = ref('')
const kind = ref('LECCION')
const target = ref<Item>()
const file = ref<File>()
const material = ref<Material>()
const destination = ref('')
const names: Record<string, string> = {
  create: 'Crear curso', edit: 'Editar curso', delete: 'Eliminar curso', addNode: 'Agregar contenido', editNode: 'Editar contenido',
  removeNode: 'Eliminar contenido', upload: 'Adjuntar material', removeFile: 'Eliminar material',
}
const heading = computed(() => action.value === 'status' ? ({ BORRADOR: 'Pasar a borrador', PUBLICADO: 'Publicar curso', ARCHIVADO: 'Archivar curso' } as Record<string, string>)[destination.value] : names[action.value])
const destructive = computed(() => ['delete', 'removeNode', 'removeFile'].includes(action.value))
const confirming = computed(() => destructive.value || action.value === 'status')
const statusTarget = shallowRef<Course>()
const publication = computed(() => {
  const c = action.value === 'status' ? statusTarget.value : course.value
  if (!c) return
  const parents = new Set(c.nodes.map(n => n.parentId))
  const empty = c.nodes.find(n => n.kind === 'LECCION' ? !n.content && !n.materials.length : !parents.has(n.id))
  if (!c.nodes.some(n => n.kind === 'LECCION')) return { tab: 'outline', label: 'Agrega la primera lección', button: 'Preparar temario' }
  if (empty) return { tab: 'outline', label: 'Completa «' + empty.title + '»', button: 'Revisar temario' }
  return { tab: '', label: 'Temario listo para publicar', button: 'Publicar curso' }
})
const groups = computed(() => [
  { key: 'all', label: 'Todos', count: matchingCourses.value.length },
  ...Object.entries(courseStates).map(([key, label]) => ({ key, label, count: matchingCourses.value.filter(c => c.status === key).length })),
])
const pending = (c: Course) => c.exams.reduce((n, e) => n + e._count.attempts, 0)
const lessons = (c: Course) => c.nodes.filter(n => n.kind === 'LECCION').length
function nextStep(c: Course) {
  if (c.status === 'ARCHIVADO') return { tab: 'outline', label: 'Consultar curso' }
  if (pending(c)) return { tab: 'exams', label: 'Calificar (' + pending(c) + ')' }
  if (c.status === 'BORRADOR') return { tab: 'outline', label: 'Preparar curso' }
  if (!c.areas.length && !c.enrollments.length) return { tab: 'assign', label: 'Ver usuarios' }
  return { tab: 'tracking', label: 'Ver seguimiento' }
}
function prepare() {
  const step = publication.value
  if (!step) return
  if (!step.tab && course.value) changeStatus(course.value, 'PUBLICADO')
  else if (step.tab === 'outline' && !outlineRows.value.length) edit('addNode')
  else openCourse(selected.value, step.tab)
}
function openCourse(id: string, section = 'outline') {
  if (!id) {
    return navigateTo('/capacitacion/cursos')
  }
  const paths: Record<string, string> = {
    outline: 'cursos', exams: 'evaluaciones', assign: 'cursos', tracking: 'seguimiento',
  }
  remember(id)
  return navigateTo({ path: '/capacitacion/' + paths[section], query: { curso: id, vista: section === 'assign' ? 'usuarios' : undefined } })
}
function changeStatus(c: Course, next: string) {
  statusTarget.value = c
  edit('status', undefined, next)
}
function edit(key: string, item?: Item, next = '', attachment?: Material) {
  target.value = item
  material.value = attachment
  action.value = key
  message.value = ''
  destination.value = next
  kind.value = 'LECCION'
  title.value = key === 'edit' ? course.value?.title ?? '' : key === 'editNode' ? item?.title ?? '' : ''
  category.value = key === 'edit' ? course.value?.category ?? '' : 'Inducción'
  selectedAreas.value = key === 'edit' && course.value ? course.value.areas.length ? course.value.areas.map(a => a.id) : ['manual'] : []
  content.value = key === 'edit' ? course.value?.description ?? '' : key === 'editNode' ? item?.content ?? '' : ''
  file.value = undefined
}
async function save(key = action.value, item = target.value, direction = 0) {
  if (busy.value) return
  busy.value = true
  message.value = ''
  const record = key === 'status' ? statusTarget.value : course.value
  const version = record?.version
  try {
    if (key === 'upload') {
      if (!file.value || !item || !version || file.value.size > maxMaterial) {
        message.value = 'Selecciona un archivo de hasta 100 MB.'
        return
      }
      const form = new FormData()
      form.set('file', file.value)
      form.set('nodeId', item.id)
      form.set('version', String(version))
      await $fetch(`${endpoint}/materials`, { method: 'POST', headers, body: form })
    }
    else {
      const result = await $fetch(endpoint, { method: 'POST', headers, body: {
        action: key, id: record?.id, version, title: title.value, category: category.value,
        areaIds: ['create', 'edit'].includes(key) ? manual.value ? [] : selectedAreas.value : undefined,
        description: content.value, content: content.value, status: destination.value,
        nodeId: item?.id, parentId: item?.id, kind: kind.value, direction, fileId: material.value?.id,
      } })
      if (key === 'create' || key === 'delete') {
        action.value = ''
        await refresh()
        await openCourse(key === 'delete' ? '' : result.id)
        toast.success(key === 'create' ? 'Curso creado' : 'Curso eliminado')
        return
      }
    }
    action.value = ''
    await refresh()
    if (key === 'status') {
      if (filter.value !== 'all') filter.value = destination.value
      toast.success(record?.title + ' · ' + courseStates[destination.value])
      return
    }
    if (key !== 'move') toast.success('Cambios guardados')
  }
  catch (e) {
    const detail = (e as { data?: { message?: string } }).data?.message ?? 'No se pudieron guardar los cambios.'
    if (action.value) message.value = detail
    else toast.error(detail)
  }
  finally { busy.value = false }
}
const preview = ref('')

const learner = ref<InstanceType<typeof MyCourses>>()
const viewing = ref<Material>()
const videoFailed = ref(false)
const isPdf = computed(() => !!viewing.value && extension(viewing.value.name) === 'pdf')
function closePreview() {
  if (preview.value) URL.revokeObjectURL(preview.value)
  preview.value = ''
  viewing.value = undefined
}
onBeforeUnmount(closePreview)
async function read(item: Material, show: boolean) {
  busy.value = true
  try {
    const blob = await $fetch<Blob>(`${endpoint}/materials/${item.id}`, { headers, responseType: 'blob' })
    const url = URL.createObjectURL(blob)
    if (show) {
      videoFailed.value = false
      viewing.value = item
      preview.value = url
    }
    else {
      const link = document.createElement('a')
      link.href = url
      link.download = item.name
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 30000)
    }
  }
  catch { toast.error('No se pudo abrir el material.') }
  finally { busy.value = false }
}
watch([course, () => route.query.editar], ([item, requested]) => {
  if (!item || requested !== '1') return
  if (item.status === 'BORRADOR') edit('edit')
  else toast.info('Para editar el curso, primero pásalo a borrador.')
  navigateTo({ path: route.path, query: { curso: item.id } }, { replace: true })
}, { immediate: true })
</script>

<template>
  <div class="min-w-0 space-y-5">
    <MyCourses v-if="learning" ref="learner" :company-id="companyId" @material="read" />
    <header v-else class="space-y-3">
      <UiBreadcrumb v-if="course">
        <UiBreadcrumbList>
          <UiBreadcrumbItem><UiBreadcrumbLink as-child><UiButton variant="link" class="h-auto p-0 text-muted-foreground" @click="openCourse('')"><ArrowLeftIcon /> Catálogo de cursos</UiButton></UiBreadcrumbLink></UiBreadcrumbItem>
          <UiBreadcrumbSeparator />
          <UiBreadcrumbItem><UiBreadcrumbPage>{{ course.category }}</UiBreadcrumbPage></UiBreadcrumbItem>
        </UiBreadcrumbList>
      </UiBreadcrumb>
      <div class="flex flex-wrap items-center gap-2">
        <h1 class="min-w-0 text-2xl font-semibold tracking-tight wrap-anywhere">{{ course?.title ?? 'Catálogo de cursos' }}</h1>
        <CourseStatus v-if="course" :status="course.status" :title="course.title" :busy="busy" @change="changeStatus(course, $event)" />
        <div class="ml-auto flex flex-wrap gap-2">
          <UiButton size="icon" variant="outline" aria-label="Actualizar" :disabled="busy || status === 'pending'" @click="refresh()"><RefreshCwIcon /></UiButton>
          <UiButton v-if="!course" @click="edit('create')"><PlusIcon /> Nuevo curso</UiButton>
          <UiDropdownMenu v-else-if="course && draft">
            <UiDropdownMenuTrigger as-child><UiButton variant="outline">Opciones del curso</UiButton></UiDropdownMenuTrigger>
            <UiDropdownMenuContent align="end">
              <UiDropdownMenuItem v-if="draft" @select="edit('edit')"><PencilIcon /> Editar datos</UiDropdownMenuItem>
              <UiDropdownMenuItem v-if="draft && !course.enrollments.length && !course.exams.length" variant="destructive" @select="edit('delete')"><Trash2Icon /> Eliminar curso</UiDropdownMenuItem>
            </UiDropdownMenuContent>
          </UiDropdownMenu>
        </div>
      </div>
    </header>
    <p v-if="!learning && error" role="alert">No se pudo cargar el catálogo. Pulsa Actualizar para volver a intentarlo.</p>
    <UiSkeleton v-else-if="!learning && !data" class="h-52" />
    <template v-else-if="!learning && data && !course">
      <div class="flex flex-wrap items-center gap-3">
        <UiTabs v-model="filter" class="max-w-full">
          <UiTabsList class="h-auto max-w-full flex-wrap">
            <UiTabsTrigger v-for="g in groups" :key="g.key" :value="g.key" class="gap-2 px-3 py-2">{{ g.label }} <span class="text-xs tabular-nums text-muted-foreground">{{ g.count }}</span></UiTabsTrigger>
          </UiTabsList>
        </UiTabs>
        <UiSelect v-model="areaFilter">
          <UiSelectTrigger class="w-full min-w-0 sm:ml-auto sm:w-64" aria-label="Filtrar cursos por sede y área">
            <UiSelectValue />
          </UiSelectTrigger>
          <UiSelectContent>
            <UiSelectItem value="all">Todas las áreas</UiSelectItem>
            <UiSelectItem v-for="a in data.areas" :key="a.id" :value="a.id">{{ a.branch.name }} · {{ a.name }}</UiSelectItem>
            <UiSelectItem value="manual">Asignación individual</UiSelectItem>
          </UiSelectContent>
        </UiSelect>
        <UiInput v-model="search" class="min-w-48 flex-1 sm:max-w-sm" placeholder="Buscar curso o categoría" aria-label="Buscar cursos" />
      </div>
      <UiEmpty v-if="!courses.length" class="border">
        <BookOpenIcon class="size-8 text-muted-foreground" />
        <UiEmptyTitle>{{ data.courses.length ? 'Sin coincidencias' : 'Crea tu primer curso' }}</UiEmptyTitle>
        <UiEmptyDescription>{{ data.courses.length ? 'Prueba otra área, estado o búsqueda.' : 'Empieza con una inducción, agrega las lecciones y publica el curso para asignarlo al personal.' }}</UiEmptyDescription>
        <UiButton v-if="!data.courses.length" @click="edit('create')"><PlusIcon /> Crear curso</UiButton>
      </UiEmpty>
      <div v-else class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <UiCard v-for="c in courses" :key="c.id" class="min-w-0 gap-4 transition-shadow hover:shadow-md">
          <UiCardHeader class="gap-3">
            <div class="flex items-center gap-2">
              <span class="grid size-9 shrink-0 place-items-center rounded-lg" :class="c.status === 'PUBLICADO' ? 'bg-emerald-500/10 text-emerald-600' : c.status === 'BORRADOR' ? 'bg-amber-500/10 text-amber-600' : 'bg-muted text-muted-foreground'"><BookOpenIcon class="size-5" /></span>
              <span class="mr-auto truncate text-sm text-muted-foreground">{{ c.category }}</span>
              <CourseStatus :status="c.status" :title="c.title" :busy="busy" @change="changeStatus(c, $event)" />
            </div>
            <UiCardTitle class="text-lg wrap-anywhere">
              <NuxtLink :to="{ path: '/capacitacion/cursos', query: { curso: c.id } }" class="hover:underline">{{ c.title }}</NuxtLink>
            </UiCardTitle>
            <p class="text-sm font-medium wrap-anywhere">{{ audience(c) }}</p>
            <UiCardDescription v-if="c.description" class="line-clamp-2 wrap-anywhere">{{ c.description }}</UiCardDescription>
          </UiCardHeader>
          <UiCardContent class="mt-auto grid grid-cols-3 divide-x text-center text-xs text-muted-foreground">
            <div v-for="(count,label) in { Lecciones: lessons(c), Exámenes: c.exams.length, Asignados: enrolled(c).length }" :key="label"><strong class="block text-lg text-foreground">{{ count }}</strong>{{ label }}</div>
          </UiCardContent>
          <UiCardFooter class="flex-wrap gap-2">
            <UiButton class="flex-1" @click="openCourse(c.id)">Ver contenido</UiButton>
            <UiButton v-if="nextStep(c).tab !== 'outline'" variant="outline" @click="openCourse(c.id, nextStep(c).tab)">{{ nextStep(c).label }}</UiButton>
          </UiCardFooter>
        </UiCard>
      </div>
    </template>
    <template v-else-if="course && data && !learning">
      <p class="text-sm font-medium">Dirigido a · {{ audience(course) }}</p>
      <p v-if="course.description" class="text-sm whitespace-pre-wrap text-muted-foreground wrap-anywhere">{{ course.description }}</p>
      <UiTabs :model-value="route.query.vista === 'usuarios' ? 'assign' : 'outline'" class="min-w-0 gap-4" @update:model-value="openCourse(course.id, String($event))">
        <UiTabsList>
          <UiTabsTrigger value="outline">Contenido</UiTabsTrigger>
          <UiTabsTrigger value="assign">Usuarios ({{ participants.length }})</UiTabsTrigger>
        </UiTabsList>
        <UiTabsContent value="outline" class="min-w-0 space-y-4">
          <UiCard v-if="draft && publication" class="flex flex-row flex-wrap items-center gap-3 border-primary/20 bg-primary/5 p-4">
            <div class="mr-auto min-w-0">
              <p class="text-xs text-muted-foreground">Preparación del curso</p>
              <strong class="wrap-anywhere">{{ publication.label }}</strong>
            </div>
            <UiButton v-if="!publication.tab || publication.tab !== 'outline' || !outlineRows.length" @click="prepare">{{ publication.button }}</UiButton>
          </UiCard>
          <section class="space-y-3">
              <h2 class="text-lg font-semibold">Temario del curso</h2>
              <div class="flex flex-wrap items-center justify-between gap-3">
                <p class="text-sm text-muted-foreground">{{ draft ? 'Agrega lecciones directamente o agrúpalas en módulos, unidades y sesiones.' : 'Para modificar el contenido, pasa el curso a borrador.' }}</p>
                <UiButton v-if="draft" @click="edit('addNode')"><PlusIcon /> Agregar contenido</UiButton>
              </div>
              <UiEmpty v-if="!outlineRows.length" class="border"><UiEmptyTitle>Temario vacío</UiEmptyTitle></UiEmpty>
              <UiCollapsible v-for="{ item, depth, first, last } in outlineRows" :key="item.id" class="space-y-3 rounded-xl border p-4" :class="item.kind !== 'LECCION' && 'bg-muted/40'" :style="{ marginLeft: depth * 14 + 'px' }">
                <div class="flex flex-wrap items-center gap-2">
                  <UiBadge variant="secondary">{{ levelNames[item.kind] }}</UiBadge>
                  <UiCollapsibleTrigger v-if="item.content || item.materials.length" as-child>
                    <UiButton variant="ghost" class="mr-auto h-auto min-w-0 whitespace-normal text-left font-semibold wrap-anywhere">{{ item.title }} <span class="text-xs font-normal text-muted-foreground">{{ item.materials.length ? item.materials.length + ' archivos' : 'Ver contenido' }}</span></UiButton>
                  </UiCollapsibleTrigger>
                  <strong v-else class="mr-auto wrap-anywhere">{{ item.title }}</strong>
                  <div v-if="draft" class="flex flex-wrap gap-1">
                    <UiButton v-if="item.kind !== 'LECCION'" variant="outline" size="sm" @click="edit('addNode', item)"><PlusIcon /> Agregar</UiButton>
                    <UiButton v-else variant="outline" size="sm" @click="edit('upload', item)"><PaperclipIcon /> Material</UiButton>
                    <UiButton size="icon" variant="ghost" :disabled="busy || first" aria-label="Subir" @click="save('move', item, -1)"><ArrowUpIcon /></UiButton>
                    <UiButton size="icon" variant="ghost" :disabled="busy || last" aria-label="Bajar" @click="save('move', item, 1)"><ArrowDownIcon /></UiButton>
                    <UiButton size="icon" variant="ghost" aria-label="Editar contenido" @click="edit('editNode', item)"><PencilIcon /></UiButton>
                    <UiButton size="icon" variant="ghost" aria-label="Eliminar contenido" @click="edit('removeNode', item)"><Trash2Icon /></UiButton>
                  </div>
                </div>
                <UiCollapsibleContent class="space-y-2">
                <p v-if="item.content" class="text-sm whitespace-pre-wrap wrap-anywhere">{{ item.content }}</p>
                <div v-for="f in item.materials" :key="f.id" class="flex flex-wrap items-center gap-2 border-t pt-2 text-sm">
                  <span class="mr-auto wrap-anywhere">{{ f.name }} · {{ Math.ceil(f.size / 1024) }} KB</span>
                  <UiButton v-if="['pdf', 'mp4', 'webm'].includes(extension(f.name))" variant="outline" size="sm" :disabled="busy" @click="read(f, true)"><EyeIcon /> Ver</UiButton>
                  <UiButton size="sm" variant="ghost" :disabled="busy" @click="read(f, false)"><DownloadIcon /> Descargar {{ extension(f.name).toUpperCase() }}</UiButton>
                  <UiButton v-if="draft" size="icon" variant="ghost" aria-label="Eliminar material" @click="edit('removeFile', item, '', f)"><Trash2Icon /></UiButton>
                </div>
                </UiCollapsibleContent>
              </UiCollapsible>
          </section>
          <UiButton v-if="course.status !== 'ARCHIVADO'" as-child variant="outline">
            <NuxtLink :to="{ path: '/capacitacion/evaluaciones', query: { curso: course.id } }">Ver evaluaciones</NuxtLink>
          </UiButton>
        </UiTabsContent>
        <UiTabsContent value="assign" class="min-w-0 space-y-4">
          <p v-if="course.areas.length" class="text-sm text-muted-foreground">Al publicar, el curso se asigna automáticamente al personal de las áreas seleccionadas y a sus futuras incorporaciones.</p>
          <TrainingAssignments :key="course.id + course.areas.map(a => a.id).join(',')" :company-id="companyId" :course="{ ...course, enrollments: participants }" :workers="eligible" @changed="refresh()" />
          <UiButton v-if="course.status === 'PUBLICADO' && participants.length" variant="outline" @click="openCourse(course.id, 'tracking')">Ver seguimiento</UiButton>
        </UiTabsContent>
      </UiTabs>
    </template>
    <UiAlertDialog :open="confirming" @update:open="v => { if (!v && !busy) action = '' }">
      <UiAlertDialogContent class="max-h-[94dvh] grid-cols-1 overflow-y-auto">
        <UiAlertDialogHeader>
          <UiAlertDialogTitle>{{ heading }}</UiAlertDialogTitle>
          <UiAlertDialogDescription class="wrap-anywhere">
            <strong class="mb-2 block text-foreground">{{ action === 'status' ? statusTarget?.title : material?.name ?? target?.title ?? course?.title }}</strong>
            <template v-if="action === 'status' && destination === 'PUBLICADO' && publication?.tab">{{ publication.label }}. {{ statusTarget?.status === 'ARCHIVADO' ? 'Pasa el curso a borrador para corregirlo.' : '' }}</template>
            <template v-else-if="action === 'status'">{{ destination === 'PUBLICADO' ? 'El curso quedará disponible para los trabajadores asignados.' : 'El curso quedará fuera de Mis cursos. Las asignaciones se conservarán.' }}</template>
            <template v-else>Esta acción no se puede deshacer.</template>
          </UiAlertDialogDescription>
        </UiAlertDialogHeader>
        <UiFieldError v-if="message">{{ message }}</UiFieldError>
        <UiAlertDialogFooter class="sm:flex-wrap">
          <UiAlertDialogCancel :disabled="busy">Cancelar</UiAlertDialogCancel>
          <UiButton v-if="action === 'status' && destination === 'PUBLICADO' && publication?.tab && statusTarget" @click="openCourse(statusTarget.id, publication.tab); action = ''">{{ publication.button }}</UiButton>
          <UiButton v-else :variant="destructive ? 'destructive' : 'default'" :disabled="busy" @click="save()">{{ busy ? 'Guardando…' : heading }}</UiButton>
        </UiAlertDialogFooter>
      </UiAlertDialogContent>
    </UiAlertDialog>
    <UiDialog :open="!!action && !confirming" @update:open="v => { if (!v && !busy) action = '' }">
      <UiDialogScrollContent class="min-w-0 grid-cols-1 p-4">
        <UiDialogHeader class="min-w-0 pr-8">
          <UiDialogTitle>{{ heading }}</UiDialogTitle>
          <UiDialogDescription class="line-clamp-2 wrap-anywhere">{{ action === 'create' ? 'El curso se guardará como borrador.' : target?.title ?? course?.title }}</UiDialogDescription>
        </UiDialogHeader>
        <form class="min-w-0 space-y-4" @submit.prevent="save()">
          <template v-if="['create', 'edit', 'addNode', 'editNode'].includes(action)">
            <UiField v-if="action === 'addNode'">
              <UiFieldLabel for="course-kind">Tipo de contenido</UiFieldLabel>
              <UiSelect v-model="kind">
                <UiSelectTrigger id="course-kind" class="w-full"><UiSelectValue /></UiSelectTrigger>
                <UiSelectContent><UiSelectItem v-for="k in childKinds(target?.kind)" :key="k" :value="k">{{ levelNames[k] }}</UiSelectItem></UiSelectContent>
              </UiSelect>
            </UiField>
            <UiField><UiFieldLabel for="course-title">Título</UiFieldLabel><UiInput id="course-title" v-model="title" maxlength="180" required /></UiField>
            <UiField v-if="action === 'create' || action === 'edit'"><UiFieldLabel for="course-category">Categoría</UiFieldLabel><UiInput id="course-category" v-model="category" maxlength="80" required /></UiField>
            <UiField v-if="action === 'create' || action === 'edit'">
              <UiFieldLabel for="course-area">Áreas destinatarias</UiFieldLabel>
              <UiSelect multiple :model-value="selectedAreas" @update:model-value="selectAreas">
                <UiSelectTrigger id="course-area" class="w-full"><UiSelectValue placeholder="Selecciona una o varias áreas" /></UiSelectTrigger>
                <UiSelectContent>
                  <UiSelectItem v-for="a in data?.areas" :key="a.id" :value="a.id">{{ a.branch.name }} · {{ a.name }}</UiSelectItem>
                  <UiSelectItem value="manual">Asignación individual</UiSelectItem>
                </UiSelectContent>
              </UiSelect>
              <UiFieldDescription v-if="manual">Selecciona a los trabajadores después de publicar.</UiFieldDescription>
              <template v-else-if="selectedAreas.length">
                <div class="flex flex-wrap gap-1">
                  <UiBadge v-for="a in data?.areas.filter(a => selectedAreas.includes(a.id))" :key="a.id" variant="secondary">{{ a.branch.name }} · {{ a.name }}</UiBadge>
                </div>
                <UiFieldDescription>Personal vigente · {{ matches }}. Asignación automática al publicar y en futuras contrataciones.</UiFieldDescription>
              </template>
              <UiFieldDescription v-if="action === 'edit' && course?.areas.some(a => !selectedAreas.includes(a.id))">Se retirarán las asignaciones automáticas del personal que quede fuera de las áreas elegidas.</UiFieldDescription>
            </UiField>
            <UiField><UiFieldLabel for="course-text">{{ action === 'create' || action === 'edit' ? 'Descripción' : 'Contenido' }}</UiFieldLabel>
              <UiTextarea id="course-text" v-model="content" class="min-h-32 resize-y" :maxlength="action === 'create' || action === 'edit' ? 3000 : 30000" />
            </UiField>
          </template>
          <UiField v-if="action === 'upload'">
            <UiFieldLabel for="course-file">PDF, DOCX, PPTX, MP4 o WebM · hasta 100 MB</UiFieldLabel>
            <UiInput id="course-file" type="file" required accept=".pdf,.docx,.pptx,.mp4,.webm" @change="file = ($event.target as HTMLInputElement).files?.[0]" />
          </UiField>
          <UiFieldError v-if="message">{{ message }}</UiFieldError>
          <UiDialogFooter>
            <UiButton type="button" variant="outline" :disabled="busy" @click="action = ''">Cancelar</UiButton>
            <UiButton type="submit" :disabled="busy || (['create', 'edit'].includes(action) && !selectedAreas.length)">{{ busy ? 'Guardando…' : heading }}</UiButton>
          </UiDialogFooter>
        </form>
      </UiDialogScrollContent>
    </UiDialog>
    <UiDialog :open="!!preview" @update:open="v => { if (!v) closePreview() }">
      <UiDialogContent
        class="max-h-[94dvh] grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] gap-2 overflow-hidden p-3"
        :class="isPdf ? 'h-[94dvh] sm:max-w-[min(96vw,80rem)]' : 'h-[min(90dvh,calc(54vw+5rem))] sm:max-w-[min(96vw,72rem)]'"
      >
        <UiDialogHeader class="min-w-0 pr-9">
          <div v-if="viewing" class="flex min-w-0 items-center gap-2">
            <UiDialogTitle class="min-w-0 flex-1 truncate" :title="viewing.name">{{ viewing.name }}</UiDialogTitle>
            <UiButton as-child variant="outline" size="sm">
              <a :href="preview" :download="viewing.name" aria-label="Descargar material"><DownloadIcon /><span class="hidden sm:inline">Descargar</span></a>
            </UiButton>
          </div>
          <UiDialogDescription class="sr-only">{{ isPdf ? 'Documento PDF' : 'Reproductor de video' }}</UiDialogDescription>
        </UiDialogHeader>
        <TrainingPdfViewer v-if="isPdf && preview" :src="preview" />
        <p v-else-if="videoFailed" role="alert">No se pudo reproducir el video. Descarga el archivo para abrirlo en tu dispositivo.</p>
        <video v-else-if="preview" controls playsinline :src="preview" class="h-full min-h-0 w-full rounded-lg bg-black object-contain" @timeupdate="learner?.activity()" @error="videoFailed = true" />
      </UiDialogContent>
    </UiDialog>
  </div>
</template>
