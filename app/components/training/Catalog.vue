<script setup lang="ts">
import { ArrowLeftIcon, ArrowDownIcon, ArrowUpIcon, BookOpenIcon, PlusIcon, PencilIcon, Trash2Icon, PaperclipIcon, UsersIcon, RefreshCwIcon, DownloadIcon, EyeIcon, ClipboardCheckIcon, ChartNoAxesCombinedIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'
import TrainingExams from './Exams.vue'
import Tracking from './Tracking.vue'
import MyCourses from './MyCourses.vue'
import { childKinds, courseStates, extension, levelNames, maxMaterial, outline } from '#shared/utils/courses'
import { limaTime } from '#shared/utils/interviews'

const props = defineProps<{ companyId: string }>()
const { token } = useAuth()
const headers = { authorization: 'Bearer ' + token.value }
const endpoint = `/api/courses/${props.companyId}` as const
const { data, refresh, error, status } = useFetch(endpoint, { headers, server: false })
type Course = NonNullable<typeof data.value>['courses'][number]
type Item = Course['nodes'][number]
type Material = Item['materials'][number]
const selected = ref('')
const course = computed(() => data.value?.courses.find(c => c.id === selected.value))
const draft = computed(() => course.value?.status === 'BORRADOR')
const outlineRows = computed(() => outline(course.value?.nodes ?? []))
const search = ref('')
const filter = ref('all')
const courses = computed(() => data.value?.courses.filter(c => (filter.value === 'all' || c.status === filter.value)
  && [c.title, c.category].some(s => s.toLowerCase().includes(search.value.trim().toLowerCase()))) ?? [])
const tab = ref('outline')
const busy = ref(false)
const action = ref('')
const message = ref('')
const title = ref('')
const category = ref('')
const content = ref('')
const kind = ref('LECCION')
const target = ref<Item>()
const file = ref<File>()
const material = ref<Material>()
const destination = ref('')
const employee = ref('')
const names: Record<string, string> = {
  create: 'Crear curso', edit: 'Editar curso', delete: 'Eliminar curso', addNode: 'Agregar contenido', editNode: 'Editar contenido',
  removeNode: 'Eliminar contenido', upload: 'Adjuntar material', removeFile: 'Eliminar material', unassign: 'Retirar asignación',
}
const heading = computed(() => action.value === 'status' ? ({ BORRADOR: 'Pasar a borrador', PUBLICADO: 'Publicar curso', ARCHIVADO: 'Archivar curso' } as Record<string, string>)[destination.value] : names[action.value])
const destructive = computed(() => ['delete', 'removeNode', 'removeFile', 'unassign'].includes(action.value))
const confirming = computed(() => destructive.value || action.value === 'status')
const workerSearch = ref('')
const area = ref('*')
const branch = ref('*')
const position = ref('*')
const chosen = ref<string[]>([])
const assigned = computed(() => new Set(course.value?.enrollments.map(e => e.employeeId)))
const available = computed(() => (data.value?.workers ?? []).filter(w => !assigned.value.has(w.id)))
const branches = computed(() => new Map(available.value.map(w => [w.branchId, w.branch])))
const inBranch = computed(() => available.value.filter(w => branch.value === '*' || w.branchId === branch.value))
const areas = computed(() => new Map(inBranch.value.map(w => [w.areaId, branch.value === '*' ? w.area + ' · ' + w.branch : w.area])))
watch(branch, () => { area.value = '*' })
const filtered = computed(() => inBranch.value.filter(w => (area.value === '*' || w.areaId === area.value)
  && (position.value === '*' || w.position === position.value)
  && [w.name, w.dni].some(v => v.toLowerCase().includes(workerSearch.value.trim().toLowerCase()))))
const allChecked = computed(() => filtered.value.length > 0 && filtered.value.every(w => chosen.value.includes(w.id)))
function toggle(ids: string[], check: boolean) {
  chosen.value = check ? [...new Set([...chosen.value, ...ids])] : chosen.value.filter(id => !ids.includes(id))
}
function openCourse(id: string) {
  selected.value = id
  tab.value = 'outline'
  chosen.value = []
  workerSearch.value = ''
  area.value = branch.value = position.value = '*'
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
  content.value = key === 'edit' ? course.value?.description ?? '' : key === 'editNode' ? item?.content ?? '' : ''
  file.value = undefined
}
async function save(key = action.value, item = target.value, direction = 0) {
  if (busy.value) return
  busy.value = true
  message.value = ''
  const version = course.value?.version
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
        action: key, id: selected.value, version, title: title.value, category: category.value,
        description: content.value, content: content.value, status: destination.value,
        nodeId: item?.id, parentId: item?.id, kind: kind.value, direction, fileId: material.value?.id,
        employees: key === 'unassign' ? [employee.value] : chosen.value,
      } })
      if (key === 'create' || key === 'delete') openCourse(key === 'delete' ? '' : result.id)
      if (key === 'assign') chosen.value = []
    }
    action.value = ''
    await refresh()
    if (key !== 'move') toast.success(key === 'assign' ? 'Curso asignado' : 'Cambios guardados')
  }
  catch (e) {
    const detail = (e as { data?: { message?: string } }).data?.message ?? 'No se pudieron guardar los cambios.'
    if (action.value) message.value = detail
    else toast.error(detail)
  }
  finally { busy.value = false }
}
const preview = ref('')
const learning = ref(false)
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
</script>

<template>
  <div class="min-w-0 space-y-5">
    <MyCourses v-if="learning" ref="learner" :company-id="companyId" @back="learning = false" @material="read" />
    <header v-else class="flex flex-wrap items-center gap-2">
      <UiButton v-if="course" variant="outline" :disabled="busy" @click="openCourse('')"><ArrowLeftIcon /> Catálogo</UiButton>
      <h1 class="mr-auto text-2xl font-semibold tracking-tight wrap-anywhere">{{ course?.title ?? 'Catálogo de cursos' }}</h1>
      <UiButton size="icon" variant="outline" aria-label="Actualizar" :disabled="busy || status === 'pending'" @click="refresh()"><RefreshCwIcon /></UiButton>
      <UiButton v-if="!course" variant="outline" @click="learning = true"><BookOpenIcon /> Mis cursos</UiButton>
      <UiButton v-if="!course" @click="edit('create')"><PlusIcon /> Nuevo curso</UiButton>
      <template v-else>
        <UiButton v-if="draft" variant="outline" @click="edit('edit')"><PencilIcon /> Editar curso</UiButton>
        <UiButton v-if="draft && !course.enrollments.length" variant="ghost" aria-label="Eliminar curso" size="icon" @click="edit('delete')"><Trash2Icon /></UiButton>
        <UiButton v-if="course.status !== 'ARCHIVADO'" variant="outline" @click="edit('status', undefined, 'ARCHIVADO')">Archivar</UiButton>
        <UiButton v-if="draft" @click="edit('status', undefined, 'PUBLICADO')">Publicar curso</UiButton>
        <UiButton v-else variant="outline" @click="edit('status', undefined, 'BORRADOR')">Pasar a borrador</UiButton>
      </template>
    </header>
    <p v-if="!learning && error" role="alert">No se pudo cargar el catálogo. Pulsa Actualizar para volver a intentarlo.</p>
    <UiSkeleton v-else-if="!learning && !data" class="h-52" />
    <template v-else-if="!learning && data && !course">
      <div class="flex flex-wrap gap-3">
        <UiInput v-model="search" class="min-w-48 flex-1" placeholder="Buscar por curso o categoría" aria-label="Buscar cursos" />
        <UiSelect v-model="filter">
          <UiSelectTrigger aria-label="Estado"><UiSelectValue /></UiSelectTrigger>
          <UiSelectContent><UiSelectItem value="all">Todos los estados</UiSelectItem><UiSelectItem v-for="(label, k) in courseStates" :key="k" :value="k">{{ label }}</UiSelectItem></UiSelectContent>
        </UiSelect>
      </div>
      <UiEmpty v-if="!courses.length" class="border">
        <BookOpenIcon class="size-8 text-muted-foreground" />
        <UiEmptyTitle>{{ data.courses.length ? 'Sin coincidencias' : 'Crea tu primer curso' }}</UiEmptyTitle>
        <UiEmptyDescription>{{ data.courses.length ? 'Prueba otra búsqueda o estado.' : 'Empieza con una inducción, agrega las lecciones y publica el curso para asignarlo al personal.' }}</UiEmptyDescription>
        <UiButton v-if="!data.courses.length" @click="edit('create')"><PlusIcon /> Crear curso</UiButton>
      </UiEmpty>
      <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <UiCard v-for="c in courses" :key="c.id" class="min-w-0 gap-4">
          <UiCardHeader>
            <div class="mb-2 flex items-center justify-between gap-2 text-xs text-muted-foreground"><span class="truncate">{{ c.category }}</span><UiBadge :variant="c.status === 'PUBLICADO' ? 'default' : 'secondary'">{{ courseStates[c.status] }}</UiBadge></div>
            <UiCardTitle class="text-lg wrap-anywhere">{{ c.title }}</UiCardTitle>
            <UiCardDescription class="line-clamp-2 wrap-anywhere">{{ c.description }}</UiCardDescription>
          </UiCardHeader>
          <UiCardContent class="mt-auto flex flex-wrap gap-4 text-sm text-muted-foreground">
            <span class="flex items-center gap-2"><BookOpenIcon class="size-4" /> {{ c.nodes.filter(n => n.kind === 'LECCION').length }} lecciones</span>
            <span class="flex items-center gap-2"><UsersIcon class="size-4" /> {{ c.enrollments.length }} asignados</span>
          </UiCardContent>
          <UiCardFooter><UiButton class="w-full" variant="outline" @click="openCourse(c.id)">Gestionar curso</UiButton></UiCardFooter>
        </UiCard>
      </div>
    </template>
    <template v-else-if="course && !learning">
      <div class="space-y-2 rounded-xl border bg-muted/30 p-4">
        <div class="flex flex-wrap items-center gap-3"><UiBadge>{{ courseStates[course.status] }}</UiBadge><span class="text-sm">{{ course.category }}</span></div>
        <p class="text-sm whitespace-pre-wrap wrap-anywhere">{{ course.description }}</p>
      </div>
      <UiTabs v-model="tab" class="gap-4">
        <UiTabsList class="h-auto max-w-full flex-wrap">
          <UiTabsTrigger value="outline"><BookOpenIcon /> Temario</UiTabsTrigger>
          <UiTabsTrigger value="assign"><UsersIcon /> Asignaciones ({{ course.enrollments.length }})</UiTabsTrigger>
          <UiTabsTrigger value="exams"><ClipboardCheckIcon /> Evaluaciones</UiTabsTrigger>
          <UiTabsTrigger value="tracking"><ChartNoAxesCombinedIcon /> Seguimiento</UiTabsTrigger>
        </UiTabsList>
        <UiTabsContent value="outline" class="space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="text-sm text-muted-foreground">{{ draft ? 'Agrega lecciones directamente o agrúpalas en módulos, unidades y sesiones.' : 'Para modificar el contenido, pasa el curso a borrador.' }}</p>
            <UiButton v-if="draft" @click="edit('addNode')"><PlusIcon /> Agregar contenido</UiButton>
          </div>
          <UiEmpty v-if="!outlineRows.length" class="border"><UiEmptyTitle>Temario vacío</UiEmptyTitle></UiEmpty>
          <article v-for="{ item, depth, first, last } in outlineRows" :key="item.id" class="space-y-3 rounded-xl border p-4" :class="item.kind !== 'LECCION' && 'bg-muted/40'" :style="{ marginLeft: depth * 14 + 'px' }">
            <div class="flex flex-wrap items-center gap-2">
              <UiBadge variant="secondary">{{ levelNames[item.kind] }}</UiBadge>
              <h3 class="mr-auto font-semibold wrap-anywhere">{{ item.title }}</h3>
              <div v-if="draft" class="flex flex-wrap gap-1">
                <UiButton v-if="item.kind !== 'LECCION'" variant="outline" size="sm" @click="edit('addNode', item)"><PlusIcon /> Agregar</UiButton>
                <UiButton v-else variant="outline" size="sm" @click="edit('upload', item)"><PaperclipIcon /> Material</UiButton>
                <UiButton size="icon" variant="ghost" :disabled="busy || first" aria-label="Subir" @click="save('move', item, -1)"><ArrowUpIcon /></UiButton>
                <UiButton size="icon" variant="ghost" :disabled="busy || last" aria-label="Bajar" @click="save('move', item, 1)"><ArrowDownIcon /></UiButton>
                <UiButton size="icon" variant="ghost" aria-label="Editar contenido" @click="edit('editNode', item)"><PencilIcon /></UiButton>
                <UiButton size="icon" variant="ghost" aria-label="Eliminar contenido" @click="edit('removeNode', item)"><Trash2Icon /></UiButton>
              </div>
            </div>
            <p v-if="item.content" class="text-sm whitespace-pre-wrap wrap-anywhere">{{ item.content }}</p>
            <div v-for="f in item.materials" :key="f.id" class="flex flex-wrap items-center gap-2 border-t pt-2 text-sm">
              <span class="mr-auto wrap-anywhere">{{ f.name }} · {{ Math.ceil(f.size / 1024) }} KB</span>
              <UiButton v-if="['pdf', 'mp4', 'webm'].includes(extension(f.name))" variant="outline" size="sm" :disabled="busy" @click="read(f, true)"><EyeIcon /> Ver</UiButton>
              <UiButton size="sm" variant="ghost" :disabled="busy" @click="read(f, false)"><DownloadIcon /> Descargar {{ extension(f.name).toUpperCase() }}</UiButton>
              <UiButton v-if="draft" size="icon" variant="ghost" aria-label="Eliminar material" @click="edit('removeFile', item, '', f)"><Trash2Icon /></UiButton>
            </div>
          </article>
        </UiTabsContent>
        <UiTabsContent value="assign" class="space-y-5">
          <UiCard v-if="course.status === 'PUBLICADO'">
            <UiCardHeader><UiCardTitle>Asignar a trabajadores</UiCardTitle><UiCardDescription>Personal con contrato vigente que aún no tiene asignado este curso.</UiCardDescription></UiCardHeader>
            <UiCardContent class="space-y-3">
              <div class="flex flex-wrap items-center gap-2">
                <UiInput v-model="workerSearch" class="min-w-44 flex-1" placeholder="Nombre o DNI" aria-label="Buscar trabajador" />
                <UiSelect v-model="branch"><UiSelectTrigger aria-label="Sede"><UiSelectValue /></UiSelectTrigger><UiSelectContent>
                  <UiSelectItem value="*">Todas las sedes</UiSelectItem><UiSelectItem v-for="[id, label] in branches" :key="id" :value="id">{{ label }}</UiSelectItem>
                </UiSelectContent></UiSelect>
                <UiSelect v-model="area"><UiSelectTrigger aria-label="Área"><UiSelectValue /></UiSelectTrigger><UiSelectContent>
                  <UiSelectItem value="*">Todas las áreas</UiSelectItem><UiSelectItem v-for="[id, label] in areas" :key="id" :value="id">{{ label }}</UiSelectItem>
                </UiSelectContent></UiSelect>
                <UiSelect v-model="position"><UiSelectTrigger aria-label="Cargo"><UiSelectValue /></UiSelectTrigger><UiSelectContent>
                  <UiSelectItem value="*">Todos los cargos</UiSelectItem><UiSelectItem v-for="p in new Set(available.map(w => w.position))" :key="p" :value="p">{{ p }}</UiSelectItem>
                </UiSelectContent></UiSelect>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <UiCheckbox id="all-workers" :model-value="allChecked" :disabled="!filtered.length" @update:model-value="toggle(filtered.map(w => w.id), !!$event)" />
                <UiLabel for="all-workers">Seleccionar resultados ({{ filtered.length }})</UiLabel>
                <UiButton v-if="chosen.length" variant="ghost" size="sm" @click="chosen = []">Limpiar selección</UiButton>
                <UiButton class="ml-auto" :disabled="!chosen.length || busy" @click="save('assign')">Asignar curso ({{ chosen.length }})</UiButton>
              </div>
              <div class="max-h-80 divide-y overflow-y-auto">
                <div v-for="w in filtered" :key="w.id" class="flex items-center gap-3 py-3">
                  <UiCheckbox :id="w.id" :model-value="chosen.includes(w.id)" @update:model-value="toggle([w.id], !!$event)" />
                  <UiLabel :for="w.id" class="flex flex-1 flex-wrap justify-between"><span>{{ w.name }} · {{ w.dni }}</span><span class="text-muted-foreground">{{ w.branch }} · {{ w.area }} · {{ w.position }}</span></UiLabel>
                </div>
                <p v-if="!filtered.length" class="py-3 text-sm text-muted-foreground">Sin trabajadores disponibles para esta selección.</p>
              </div>
            </UiCardContent>
          </UiCard>
          <p v-else class="text-sm text-muted-foreground">Publica el curso para asignarlo al personal.</p>
          <h3 class="font-semibold">Personal asignado</h3>
          <UiEmpty v-if="!course.enrollments.length" class="border"><UiEmptyTitle>Sin asignaciones</UiEmptyTitle></UiEmpty>
          <div v-for="e in course.enrollments" :key="e.employeeId" class="flex flex-wrap items-center gap-2 border-b pb-3 text-sm">
            <strong class="mr-auto">{{ e.employee.fullName }}</strong>
            <span class="text-muted-foreground">{{ limaTime(e.assignedAt) }}</span>
            <UiButton size="sm" variant="outline" @click="employee = e.employeeId; edit('unassign')">Retirar</UiButton>
          </div>
        </UiTabsContent>
        <UiTabsContent value="exams">
          <TrainingExams :key="course.id" :company-id="companyId" :course="course" />
        </UiTabsContent>
        <UiTabsContent value="tracking" class="min-w-0">
          <Tracking :key="course.id" :company-id="companyId" :course-id="course.id" :title="course.title" />
        </UiTabsContent>
      </UiTabs>
    </template>
    <UiAlertDialog :open="confirming" @update:open="v => { if (!v && !busy) action = '' }">
      <UiAlertDialogContent class="max-h-[94dvh] grid-cols-1 overflow-y-auto">
        <UiAlertDialogHeader>
          <UiAlertDialogTitle>{{ heading }}</UiAlertDialogTitle>
          <UiAlertDialogDescription class="wrap-anywhere">
            <strong class="mb-2 block text-foreground">{{ action === 'unassign' ? course?.enrollments.find(e => e.employeeId === employee)?.employee.fullName : material?.name ?? target?.title ?? course?.title }}</strong>
            <template v-if="action === 'status'">{{ destination === 'PUBLICADO' ? 'El curso quedará disponible para los trabajadores asignados.' : 'El curso dejará de estar disponible para el personal hasta que lo vuelvas a publicar. Las asignaciones se conservarán.' }}</template>
            <template v-else>{{ action === 'unassign' ? 'El trabajador dejará de tener asignado este curso.' : 'Esta acción no se puede deshacer.' }}</template>
          </UiAlertDialogDescription>
        </UiAlertDialogHeader>
        <UiFieldError v-if="message">{{ message }}</UiFieldError>
        <UiAlertDialogFooter class="sm:flex-wrap">
          <UiAlertDialogCancel :disabled="busy">Cancelar</UiAlertDialogCancel>
          <UiButton :variant="destructive ? 'destructive' : 'default'" :disabled="busy" @click="save()">{{ busy ? 'Guardando…' : heading }}</UiButton>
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
            <UiButton type="submit" :disabled="busy">{{ busy ? 'Guardando…' : heading }}</UiButton>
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
