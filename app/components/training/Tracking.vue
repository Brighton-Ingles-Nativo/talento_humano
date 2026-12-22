<script setup lang="ts">
import { DownloadIcon, RefreshCwIcon, ChevronRightIcon } from '@lucide/vue'
import { ProgressRoot, ProgressIndicator } from 'reka-ui'
import { toast } from 'vue-sonner'
import { outline } from '#shared/utils/courses'
import { learningSummary } from '#shared/utils/learning'
import { attemptState } from '#shared/utils/exams'
import { limaTime } from '#shared/utils/interviews'

const props = defineProps<{ companyId: string, courseId: string, title: string }>()
const { token } = useAuth()
const { data, refresh, error, status } = useFetch(`/api/rrhh/capacitaciones/courses/${props.companyId}/progress` as const, {
  headers: { authorization: 'Bearer ' + token.value }, query: { courseId: props.courseId }, server: false,
})
const search = ref('')
const filter = ref('Todos')
const selected = ref('')
const exporting = ref(false)
const date = (d?: string | null) => d ? limaTime(d) : '—'
function duration(ms: number) {
  if (!ms) return 'Sin medir'
  const sec = Math.floor(ms / 1000)
  return [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60].map(n => String(n).padStart(2, '0')).join(':')
}
const lessons = computed(() => {
  const nodes = data.value?.nodes ?? []
  return outline(nodes).filter(r => r.item.kind === 'LECCION').map(({ item }) => {
    const path = []
    let parent = nodes.find(n => n.id === item.parentId)
    while (parent) {
      path.unshift(parent.title)
      const id = parent.parentId
      parent = nodes.find(n => n.id === id)
    }
    return { id: item.id, title: item.title, path: path.join(' / ') }
  })
})
const rows = computed(() => {
  const course = data.value
  if (!course) return []
  return course.enrollments.map(({ employeeId, employee, assignedAt }) => {
    const { fullName, dni, contracts, lessonProgress, examAttempts } = employee
    const contract = contracts[0]
    const progress = new Map(lessonProgress.map(p => [p.nodeId, p]))
    const units = lessons.value.map(l => ({ ...l, record: progress.get(l.id) }))
    const exams = course.exams.map(e => {
      const attempts = examAttempts.filter(a => a.examId === e.id)
      const passed = attempts.findLast(a => a.score !== null && a.score >= e.minimum)
      const scores = attempts.flatMap(a => a.score === null ? [] : [a.score])
      const remaining = e.tries + attempts.filter(a => a.retake).length - attempts.length
      return { ...e, attempts, passed, remaining, best: scores.length ? Math.max(...scores) : null }
    })
    const required = exams.filter(e => e.enabled && e.required)
    const pending = required.filter(e => !e.passed)
    const { done, percent, average, finished } = learningSummary(units.map(l => l.record?.completedAt), exams)
    const activity = [
      ...units.flatMap(l => l.record ? [{ name: [l.path, l.title].filter(Boolean).join(' / '), start: l.record.startedAt, last: l.record.lastAt, ms: l.record.activeMs }] : []),
      ...examAttempts.map(a => ({ name: 'Evaluación · ' + exams.find(e => e.id === a.examId)?.title, start: a.startedAt, last: a.submittedAt ?? a.lastAt ?? a.startedAt, ms: a.activeMs })),
    ].sort((a, b) => b.last.localeCompare(a.last))
    const started = activity.map(a => a.start).sort()[0]
    const last = activity[0]
    const active = activity.reduce((s, a) => s + a.ms, 0)
    const state = finished ? 'Completado' : !started ? 'Sin iniciar'
      : pending.some(e => e.attempts.some(a => a.submittedAt && a.score === null)) ? 'Por calificar'
        : pending.some(e => !e.remaining && e.attempts[0] && attemptState(e.attempts[0], e.minimum) !== 'En curso') ? 'Requiere reevaluación'
          : percent === 100 ? 'Evaluación pendiente' : 'En progreso'
    return { employeeId, fullName, dni, assignedAt, contract, units, done, percent, exams, required, pending, average, started, last, active, finished, state }
  })
})
const states = ['Todos', 'Sin iniciar', 'En progreso', 'Evaluación pendiente', 'Por calificar', 'Requiere reevaluación', 'Completado']
const visible = computed(() => rows.value.filter(r => (filter.value === 'Todos' || r.state === filter.value)
  && [r.fullName, r.dni, r.contract?.position, r.contract?.branch.name, r.contract?.branchArea.name].join(' ').toLowerCase().includes(search.value.trim().toLowerCase())))
const current = computed(() => rows.value.find(r => r.employeeId === selected.value))
async function download() {
  exporting.value = true
  try {
    const { default: ExcelJS } = await import('exceljs')
    const book = new ExcelJS.Workbook()
    const summary = book.addWorksheet('Seguimiento')
    const details = book.addWorksheet('Lecciones')
    const results = book.addWorksheet('Evaluaciones')
    const common = ['Curso', 'DNI', 'Trabajador']
    summary.addRow([...common, 'Sede', 'Área', 'Cargo', 'Estado', 'Asignación', 'Inicio', 'Última actividad', 'Contenido reciente', 'Tiempo activo', 'Lecciones completas', 'Total', 'Avance (%)', 'Promedio', 'Finalización'])
    details.addRow([...common, 'Ruta', 'Lección', 'Inicio', 'Última actividad', 'Visitas', 'Tiempo activo', 'Finalización'])
    results.addRow([...common, 'Evaluación', 'Obligatoria', 'Activa', 'Nota mínima', 'Intento', 'Inicio', 'Entrega', 'Nota', 'Resultado', 'Tiempo activo', 'Calificación manual'])
    for (const r of visible.value) {
      const keys = [props.title, r.dni, r.fullName]
      summary.addRow([...keys, r.contract?.branch.name, r.contract?.branchArea.name, r.contract?.position, r.state, date(r.assignedAt), date(r.started), date(r.last?.last), r.last?.name, duration(r.active), r.done, r.units.length, r.percent, r.average, date(r.finished)])
      for (const l of r.units) details.addRow([...keys, l.path, l.title, date(l.record?.startedAt), date(l.record?.lastAt), l.record?.visits ?? 0, duration(l.record?.activeMs ?? 0), date(l.record?.completedAt)])
      for (const e of r.exams) {
        const cols = [...keys, e.title, e.required ? 'Sí' : 'No', e.enabled ? 'Sí' : 'No', e.minimum]
        if (!e.attempts.length) results.addRow([...cols, 0, '', '', '', 'Sin iniciar'])
        for (const a of e.attempts) results.addRow([...cols, a.number, date(a.startedAt), date(a.submittedAt), a.score, attemptState(a, e.minimum), duration(a.activeMs), date(a.gradedAt)])
      }
    }
    for (const sheet of book.worksheets) {
      sheet.views = [{ state: 'frozen', ySplit: 1 }]
      sheet.getRow(1).font = { bold: true }
      sheet.columns.forEach(c => { c.width = 24 })
    }
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([await book.xlsx.writeBuffer()]))
    link.download = 'Seguimiento - ' + props.title + '.xlsx'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }
  catch { toast.error('No se pudo exportar el seguimiento.') }
  finally { exporting.value = false }
}
</script>
<template>
  <div class="min-w-0 space-y-4">
    <div class="flex flex-wrap items-center gap-2">
      <h3 class="mr-auto font-semibold">Seguimiento del aprendizaje</h3>
      <UiButton variant="outline" size="sm" :disabled="status === 'pending'" @click="refresh()"><RefreshCwIcon /> Actualizar</UiButton>
      <UiButton size="sm" :disabled="!visible.length || exporting" @click="download"><DownloadIcon /> Exportar Excel ({{ visible.length }})</UiButton>
    </div>
    <p v-if="error" role="alert">No se pudo cargar el seguimiento. Vuelve a actualizar.</p>
    <UiSkeleton v-else-if="!data" class="h-32" />
    <UiEmpty v-else-if="!rows.length" class="border"><UiEmptyTitle>Sin trabajadores asignados</UiEmptyTitle><UiEmptyDescription><NuxtLink class="underline" :to="{ path: '/capacitacion/cursos', query: { curso: courseId, vista: 'usuarios' } }">Ver usuarios del curso</NuxtLink></UiEmptyDescription></UiEmpty>
    <template v-else>
      <div class="flex flex-wrap gap-2">
        <UiButton v-for="s in states" :key="s" size="sm" :variant="filter === s ? 'default' : 'outline'" :aria-pressed="filter === s" @click="filter = s">
          {{ s }} · {{ s === 'Todos' ? rows.length : rows.filter(r => r.state === s).length }}
        </UiButton>
      </div>
      <UiInput v-model="search" placeholder="Buscar por trabajador, DNI, sede, área o cargo" aria-label="Buscar trabajador" />
      <UiTable>
        <UiTableHeader><UiTableRow>
          <UiTableHead>Trabajador</UiTableHead><UiTableHead>Lecciones</UiTableHead><UiTableHead>Promedio</UiTableHead>
          <UiTableHead>Tiempo activo</UiTableHead><UiTableHead>Última actividad</UiTableHead><UiTableHead>Estado</UiTableHead><UiTableHead />
        </UiTableRow></UiTableHeader>
        <UiTableBody>
          <UiTableRow v-for="r in visible" :key="r.employeeId" class="cursor-pointer" @click="selected = r.employeeId">
            <UiTableCell><UiButton variant="link" class="h-auto p-0">{{ r.fullName }}</UiButton><p class="text-xs text-muted-foreground">{{ r.dni }} · {{ r.contract?.branchArea.name ?? 'Sin contrato activo' }}</p></UiTableCell>
            <UiTableCell class="min-w-28">{{ r.done }}/{{ lessons.length }} · {{ r.percent }}%
              <ProgressRoot :model-value="r.percent" class="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" aria-label="Avance de lecciones">
                <ProgressIndicator class="h-full bg-primary" :style="{ width: r.percent + '%' }" />
              </ProgressRoot>
            </UiTableCell>
            <UiTableCell>{{ r.average === null ? '—' : r.average + '/100' }}</UiTableCell>
            <UiTableCell>{{ duration(r.active) }}</UiTableCell>
            <UiTableCell>{{ date(r.last?.last) }}<p class="max-w-44 truncate text-xs text-muted-foreground" :title="r.last?.name">{{ r.last?.name }}</p></UiTableCell>
            <UiTableCell><UiBadge :variant="r.finished ? 'default' : 'secondary'">{{ r.state }}</UiBadge></UiTableCell>
            <UiTableCell><ChevronRightIcon class="size-4" /></UiTableCell>
          </UiTableRow>
        </UiTableBody>
      </UiTable>
      <p v-if="!visible.length" class="text-sm">Sin coincidencias para estos filtros.</p>
      <p class="text-xs text-muted-foreground">El avance mide lecciones completadas. Para finalizar se requiere también aprobar las evaluaciones obligatorias activas. El promedio usa la mejor nota de cada evaluación activa calificada.</p>
    </template>
    <UiSheet :open="!!current" @update:open="v => { if (!v) selected = '' }">
      <UiSheetContent v-if="current" class="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
        <UiSheetHeader class="border-b pr-10">
          <UiSheetTitle>{{ current.fullName }}</UiSheetTitle>
          <UiSheetDescription>{{ current.dni }} · {{ current.contract ? [current.contract.branch.name, current.contract.branchArea.name, current.contract.position].join(' / ') : 'Sin contrato activo' }}</UiSheetDescription>
        </UiSheetHeader>
        <div class="min-h-0 space-y-5 overflow-y-auto p-5 wrap-anywhere">
          <div class="flex flex-wrap items-center gap-2"><strong>{{ title }}</strong><UiBadge>{{ current.state }}</UiBadge></div>
          <dl class="grid grid-cols-2 gap-3 rounded-lg bg-muted/50 p-4 [&_dt]:text-xs [&_dt]:text-muted-foreground">
            <div><dt>Asignación</dt><dd>{{ date(current.assignedAt) }}</dd></div>
            <div><dt>Inicio</dt><dd>{{ date(current.started) }}</dd></div>
            <div><dt>Última actividad</dt><dd>{{ date(current.last?.last) }}</dd></div>
            <div><dt>Finalización</dt><dd>{{ date(current.finished) }}</dd></div>
            <div><dt>Tiempo activo (hh:mm:ss)</dt><dd>{{ duration(current.active) }}</dd></div>
            <div><dt>Promedio</dt><dd>{{ current.average === null ? 'Sin nota' : current.average + '/100' }}</dd></div>
            <div class="col-span-2"><dt>Último contenido</dt><dd>{{ current.last?.name ?? 'Sin actividad' }}</dd></div>
          </dl>
          <div v-if="!current.finished" class="rounded-lg border p-3">
            <strong>Pendiente para finalizar</strong>
            <p v-if="current.done < lessons.length">Lecciones por completar · {{ lessons.length - current.done }}</p>
            <p v-for="e in current.pending" :key="e.id">{{ e.title }} · {{ e.attempts[0] ? attemptState(e.attempts[0], e.minimum) : 'Sin iniciar' }}</p>
          </div>
          <section class="space-y-3">
            <h4 class="font-semibold">Lecciones · {{ current.done }}/{{ lessons.length }} ({{ current.percent }}%)</h4>
            <div v-for="l in current.units" :key="l.id" class="space-y-1 border-b pb-3">
              <p class="text-xs text-muted-foreground">{{ l.path }}</p>
              <div class="flex flex-wrap items-center justify-between gap-2"><strong>{{ l.title }}</strong><UiBadge variant="outline">{{ l.record?.completedAt ? 'Completada' : l.record ? 'En progreso' : 'Sin iniciar' }}</UiBadge></div>
              <template v-if="l.record">
                <p>Visitas · {{ l.record.visits }} · Tiempo activo · {{ duration(l.record.activeMs) }}</p>
                <p class="text-xs text-muted-foreground">Inicio {{ date(l.record.startedAt) }} · Última actividad {{ date(l.record.lastAt) }} · Fin {{ date(l.record.completedAt) }}</p>
              </template>
            </div>
          </section>
          <section class="space-y-3">
            <h4 v-if="current.required.length" class="font-semibold">Evaluaciones obligatorias aprobadas · {{ current.required.length - current.pending.length }}/{{ current.required.length }}</h4>
            <p v-if="!current.exams.length">Sin evaluaciones configuradas.</p>
            <UiCard v-for="e in current.exams" :key="e.id" class="gap-2 p-3">
              <strong>{{ e.title }} · {{ !e.enabled ? 'Inactiva' : e.required ? 'Obligatoria' : 'Opcional' }}</strong>
              <p>Mínimo {{ e.minimum }}/100 · Mejor nota {{ e.best ?? '—' }} · {{ e.minutes }} min · Intentos restantes {{ e.remaining }}</p>
              <div v-for="a in e.attempts" :key="a.number" class="space-y-1 border-t pt-2">
                <p>Intento {{ a.number }} · {{ attemptState(a, e.minimum) }} · {{ a.score ?? '—' }} <span v-if="a.retake">· Reevaluación autorizada</span></p>
                <p class="text-xs text-muted-foreground">Inicio {{ date(a.startedAt) }} · {{ a.submittedAt ? 'Entrega ' + date(a.submittedAt) : 'Vencimiento ' + date(a.expiresAt) }} · Tiempo activo {{ duration(a.activeMs) }}</p>
                <p v-if="a.gradedAt" class="text-xs">Calificación manual {{ date(a.gradedAt) }}</p>
              </div>
            </UiCard>
          </section>
        </div>
      </UiSheetContent>
    </UiSheet>
  </div>
</template>
