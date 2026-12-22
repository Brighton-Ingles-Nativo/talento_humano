<script setup lang="ts">
import { toast } from 'vue-sonner'
import { limaTime } from '#shared/utils/interviews'

const props = defineProps<{
  companyId: string
  course: {
    id: string
    version: number
    status: string
    areas: { id: string }[]
    enrollments: { employeeId: string, employee: { fullName: string }, assignedAt: string, automatic: boolean }[]
  }
  workers: { id: string, name: string, dni: string, branchId: string, branch: string, areaId: string, area: string, position: string }[]
}>()
const emit = defineEmits<{ changed: [] }>()
const { token } = useAuth()
const busy = ref(false)
const employee = ref('')
const workerSearch = ref('')
const area = ref('*')
const branch = ref('*')
const position = ref('*')
const chosen = ref<string[]>([])
const assigned = computed(() => new Set(props.course.enrollments.map(e => e.employeeId)))
const available = computed(() => props.workers.filter(w => !assigned.value.has(w.id)))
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

async function save(action: 'assign' | 'unassign') {
  if (busy.value) return
  busy.value = true
  try {
    await $fetch(`/api/rrhh/capacitaciones/courses/${props.companyId}` as const, {
      method: 'POST',
      headers: { authorization: 'Bearer ' + token.value },
      body: {
        action, id: props.course.id, version: props.course.version,
        employees: action === 'assign' ? chosen.value : [employee.value],
      },
    })
    chosen.value = []
    employee.value = ''
    emit('changed')
    toast.success(action === 'assign' ? 'Curso asignado' : 'Asignación retirada')
  }
  catch (error) {
    toast.error((error as { data?: { message?: string } }).data?.message ?? 'No se pudo actualizar la asignación.')
  }
  finally { busy.value = false }
}
</script>

<template>
  <div class="space-y-5">
    <UiCard v-if="course.status === 'PUBLICADO' && available.length">
      <UiCardHeader><UiCardTitle>Agregar usuarios</UiCardTitle><UiCardDescription>Personal con contrato vigente que aún no tiene asignado este curso.</UiCardDescription></UiCardHeader>
      <UiCardContent class="space-y-3">
        <div class="flex flex-wrap items-center gap-2">
          <UiInput v-model="workerSearch" class="min-w-44 flex-1" placeholder="Nombre o DNI" aria-label="Buscar trabajador" />
          <UiSelect v-if="course.areas.length !== 1" v-model="branch"><UiSelectTrigger aria-label="Sede"><UiSelectValue /></UiSelectTrigger><UiSelectContent>
            <UiSelectItem value="*">Todas las sedes</UiSelectItem><UiSelectItem v-for="[id, label] in branches" :key="id" :value="id">{{ label }}</UiSelectItem>
          </UiSelectContent></UiSelect>
          <UiSelect v-if="course.areas.length !== 1" v-model="area"><UiSelectTrigger aria-label="Área"><UiSelectValue /></UiSelectTrigger><UiSelectContent>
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
    <p v-else-if="course.status !== 'PUBLICADO'" class="text-sm text-muted-foreground">Publica el curso para asignarlo al personal.</p>
    <h3 class="font-semibold">Personal asignado</h3>
    <UiEmpty v-if="!course.enrollments.length" class="border"><UiEmptyTitle>Sin asignaciones</UiEmptyTitle></UiEmpty>
    <div v-for="e in course.enrollments" :key="e.employeeId" class="flex flex-wrap items-center gap-2 border-b pb-3 text-sm">
      <strong class="mr-auto">{{ e.employee.fullName }}</strong>
      <span class="text-muted-foreground">{{ limaTime(e.assignedAt) }}</span>
      <UiBadge variant="secondary">{{ e.automatic ? 'Por área' : 'Individual' }}</UiBadge>
      <UiButton v-if="!e.automatic" size="sm" variant="outline" @click="employee = e.employeeId">Retirar</UiButton>
    </div>
    <UiAlertDialog :open="!!employee" @update:open="v => { if (!v && !busy) employee = '' }">
      <UiAlertDialogContent>
        <UiAlertDialogHeader>
          <UiAlertDialogTitle>¿Retirar asignación?</UiAlertDialogTitle>
          <UiAlertDialogDescription>{{ course.enrollments.find(e => e.employeeId === employee)?.employee.fullName }} dejará de tener acceso al curso.</UiAlertDialogDescription>
        </UiAlertDialogHeader>
        <UiAlertDialogFooter>
          <UiAlertDialogCancel :disabled="busy">Cancelar</UiAlertDialogCancel>
          <UiButton variant="destructive" :disabled="busy" @click="save('unassign')">Retirar</UiButton>
        </UiAlertDialogFooter>
      </UiAlertDialogContent>
    </UiAlertDialog>
  </div>
</template>
