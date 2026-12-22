<script setup lang="ts">
import { DownloadIcon, FileSpreadsheetIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { attendanceTemplate, readAttendance } from '~/utils/attendanceExcel'
import { clocks, clockLabels, type ImportRow } from '#shared/utils/attendance'

const props = defineProps<{ companyId: string }>()
const emit = defineEmits<{ saved: [date: string] }>()
const { token } = useAuth()
const endpoint = `/api/rrhh/planillas/attendance/${props.companyId}` as const
const headers = { authorization: 'Bearer ' + token.value }
const open = ref(false)
const busy = ref(false)
const error = ref('')
const rows = ref<ImportRow[]>([])
const review = ref<{ name: string, error: string }[]>([])
const errors = computed(() => review.value.filter(r => r.error).length)
const page = ref(1)
const visible = computed(() => rows.value.map((row, i) => ({ ...row, ...review.value[i] })).slice((page.value - 1) * 20, page.value * 20))
function clear() {
  rows.value = []
  review.value = []
  error.value = ''
  page.value = 1
}
async function download() {
  const url = URL.createObjectURL(new Blob([await attendanceTemplate()]))
  const a = document.createElement('a')
  a.href = url
  a.download = 'Marcaciones.xlsx'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
async function preview(event: Event) {
  clear()
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  busy.value = true
  try {
    if (!file.name.toLowerCase().endsWith('.xlsx') || file.size > 5242880) throw new Error('Elige un archivo .xlsx de hasta 5 MB.')
    const input = await readAttendance(await file.arrayBuffer())
    review.value = await $fetch(endpoint, { method: 'POST', headers, body: { action: 'preview', rows: input } })
    rows.value = input
  }
  catch (e) {
    error.value = (e as Error).message || 'No se pudo leer el archivo.'
  }
  finally {
    busy.value = false
  }
}
async function commit() {
  if (busy.value || errors.value || !rows.value.length) return
  busy.value = true
  try {
    await $fetch(endpoint, { method: 'POST', headers, body: { action: 'import', rows: rows.value } })
    toast.success(rows.value.length + ' jornadas importadas')
    open.value = false
    emit('saved', rows.value[0]!.date)
  }
  catch (e) {
    error.value = (e as { data?: { message: string } }).data?.message ?? 'No se pudo importar. Vuelve a validar el archivo.'
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <UiButton variant="outline" @click="clear(); open = true"><FileSpreadsheetIcon /> Importar Excel</UiButton>
  <UiDialog :open="open" @update:open="v => { if (!busy) open = v }">
    <UiDialogScrollContent class="min-w-0 sm:max-w-4xl">
      <UiDialogHeader>
        <UiDialogTitle>Importar marcaciones</UiDialogTitle>
        <UiDialogDescription>Una fila por DNI y fecha de inicio del turno. Hasta 2000 jornadas por archivo .xlsx de 5 MB.</UiDialogDescription>
      </UiDialogHeader>
      <div class="flex min-w-0 flex-wrap gap-2">
        <UiButton variant="outline" @click="download"><DownloadIcon /> Descargar plantilla</UiButton>
        <UiInput class="min-w-52 flex-1" type="file" aria-label="Archivo de marcaciones" accept=".xlsx" :disabled="busy" @change="preview" />
      </div>
      <UiFieldError v-if="error">{{ error }}</UiFieldError>
      <p v-if="busy">Procesando…</p>
      <template v-if="rows.length">
        <p class="text-sm">{{ rows.length }} jornadas · {{ errors }} con errores. {{ errors ? 'Corrige el Excel y vuelve a cargarlo.' : 'Listo para importar.' }}</p>
        <div class="min-w-0 overflow-hidden rounded-lg border">
          <UiTable>
            <UiTableHeader><UiTableRow>
              <UiTableHead>Fila</UiTableHead><UiTableHead>Trabajador</UiTableHead><UiTableHead>Fecha</UiTableHead>
              <UiTableHead v-for="label in clockLabels" :key="label">{{ label }}</UiTableHead><UiTableHead>Validación</UiTableHead>
            </UiTableRow></UiTableHeader>
            <UiTableBody>
              <UiTableRow v-for="r in visible" :key="r.line">
                <UiTableCell>{{ r.line }}</UiTableCell><UiTableCell>{{ r.name }}<p>{{ r.dni }}</p></UiTableCell><UiTableCell>{{ r.date }}</UiTableCell>
                <UiTableCell v-for="k in clocks" :key="k">{{ r[k] || '—' }}</UiTableCell>
                <UiTableCell class="min-w-36 whitespace-normal" :class="r.error && 'text-destructive'">{{ r.error || 'Correcto' }}</UiTableCell>
              </UiTableRow>
            </UiTableBody>
          </UiTable>
        </div>
        <OrganizationListPagination v-model="page" :total="rows.length" :page-size="20" />
      </template>
      <UiDialogFooter>
        <UiButton variant="outline" :disabled="busy" @click="open = false">Cancelar</UiButton>
        <UiButton :disabled="busy || !rows.length || !!errors" @click="commit">Confirmar importación</UiButton>
      </UiDialogFooter>
    </UiDialogScrollContent>
  </UiDialog>
</template>
