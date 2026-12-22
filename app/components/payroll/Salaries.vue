<script setup lang="ts">
import { RefreshCwIcon, HistoryIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { limaTime } from '#shared/utils/interviews'
import { displayDate } from '#shared/utils/tareo'
import { soles } from '#shared/utils/payroll'

const props = defineProps<{ companyId: string }>()
const { token } = useAuth()
const headers = { authorization: 'Bearer ' + token.value }
const endpoint = `/api/rrhh/planillas/payroll/${props.companyId}/salaries` as const
const { data, error, refresh, status } = useFetch(endpoint, { headers, server: false })
const date = ref(limaTime(new Date()).slice(0, 10))
const search = ref('')
const filter = ref('active')
const page = ref(1)
const id = ref('')
const current = computed(() => data.value?.find(c => c.id === id.value))
const amount = ref('')
const reason = ref('')
const effective = ref('')
const busy = ref(false)
const message = ref('')
const rows = computed(() => (data.value ?? []).map(c => ({
  ...c, active: c.start <= date.value && (!c.end || c.end >= date.value),
  salary: c.history.find(s => s.from <= date.value),
})).filter(c => (filter.value === 'all' || c.active)
  && [c.name, c.dni, c.branch, c.area, c.position].some(s => s.toLowerCase().includes(search.value.trim().toLowerCase()))))
watch([search, date, filter], () => { page.value = 1 })
function show(contract: string) {
  id.value = contract
  effective.value = current.value && date.value < current.value.start ? current.value.start : date.value
  message.value = reason.value = amount.value = ''
}
async function save() {
  if (!current.value || busy.value) return
  busy.value = true
  message.value = ''
  try {
    await $fetch(endpoint, { method: 'POST', headers, body: {
      id: id.value, version: current.value.history.length - 1, amount: amount.value, date: effective.value, reason: reason.value,
    } })
    await refresh()
    amount.value = reason.value = ''
    toast.success('Cambio salarial registrado')
  }
  catch (e) { message.value = (e as { data?: { message?: string } }).data?.message ?? 'No se pudo guardar el sueldo.' }
  finally { busy.value = false }
}
</script>

<template>
  <div class="min-w-0 space-y-5">
    <header class="flex flex-wrap items-center gap-2">
      <h1 class="mr-auto text-2xl font-semibold tracking-tight">Remuneraciones</h1>
      <UiButton variant="outline" size="icon" aria-label="Actualizar" @click="refresh()"><RefreshCwIcon /></UiButton>
      <UiButton as-child><NuxtLink to="/planillas/periodos-de-pago">Periodos de pago</NuxtLink></UiButton>
    </header>
    <div class="flex flex-wrap items-center gap-2">
      <UiInput v-model="search" placeholder="Nombre, DNI, sede, área o cargo" aria-label="Buscar trabajador" class="min-w-52 flex-1" />
      <UiSelect v-model="filter">
        <UiSelectTrigger aria-label="Contratos"><UiSelectValue /></UiSelectTrigger>
        <UiSelectContent><UiSelectItem value="active">Contratos vigentes</UiSelectItem><UiSelectItem value="all">Todos los contratos</UiSelectItem></UiSelectContent>
      </UiSelect>
      <UiLabel for="as-of">Sueldo al</UiLabel><UiInput id="as-of" v-model="date" type="date" class="w-44" />
    </div>
    <p v-if="error" role="alert">No se pudieron cargar los contratos.</p>
    <UiSkeleton v-else-if="status === 'pending'" class="h-52" />
    <UiEmpty v-else-if="!rows.length" class="border"><UiEmptyTitle>Sin contratos para esta selección</UiEmptyTitle></UiEmpty>
    <template v-else>
      <div class="overflow-hidden rounded-xl border">
        <UiTable>
          <UiTableHeader><UiTableRow>
            <UiTableHead class="pl-4">Trabajador</UiTableHead><UiTableHead>Sede y área</UiTableHead><UiTableHead>Cargo</UiTableHead>
            <UiTableHead>Contrato</UiTableHead><UiTableHead class="text-right">Sueldo mensual</UiTableHead><UiTableHead />
          </UiTableRow></UiTableHeader>
          <UiTableBody>
            <UiTableRow v-for="c in rows.slice((page - 1) * 15, page * 15)" :key="c.id" class="cursor-pointer" @click="show(c.id)">
              <UiTableCell class="pl-4"><strong>{{ c.name }}</strong><p class="text-muted-foreground">{{ c.dni }}</p></UiTableCell>
              <UiTableCell>{{ c.branch }}<p class="text-muted-foreground">{{ c.area }}</p></UiTableCell>
              <UiTableCell>{{ c.position }}</UiTableCell>
              <UiTableCell>{{ displayDate(c.start) }} – {{ c.end ? displayDate(c.end) : 'Indefinido' }}</UiTableCell>
              <UiTableCell class="text-right font-semibold tabular-nums">{{ c.active && c.salary ? soles(c.salary.amount) : 'Fuera de vigencia' }}</UiTableCell>
              <UiTableCell class="text-right"><UiButton size="sm" variant="outline"><HistoryIcon /> Ver ficha</UiButton></UiTableCell>
            </UiTableRow>
          </UiTableBody>
        </UiTable>
      </div>
      <OrganizationListPagination v-model="page" :total="rows.length" :page-size="15" />
    </template>
    <UiSheet :open="!!current" @update:open="v => { if (!v && !busy) id = '' }">
      <UiSheetContent v-if="current" class="data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <UiSheetHeader class="border-b p-5">
          <UiSheetTitle>{{ current.name }}</UiSheetTitle>
          <UiSheetDescription>{{ current.position }} · {{ current.branch }} · {{ current.type }}</UiSheetDescription>
        </UiSheetHeader>
        <div class="min-h-0 space-y-5 overflow-y-auto px-5 pb-6">
          <form class="space-y-3 rounded-xl border p-4" @submit.prevent="save">
            <h3 class="font-semibold">Registrar cambio salarial</h3>
            <UiField><UiFieldLabel for="salary-start">Vigente desde</UiFieldLabel><UiInput id="salary-start" v-model="effective" type="date" :min="current.start" :max="current.end ?? undefined" required /></UiField>
            <UiField><UiFieldLabel for="salary">Nuevo sueldo mensual (S/)</UiFieldLabel><UiInput id="salary" v-model="amount" type="number" step="0.01" min="0.01" required /></UiField>
            <UiField><UiFieldLabel for="salary-reason">Motivo</UiFieldLabel><UiTextarea id="salary-reason" v-model="reason" maxlength="500" required /></UiField>
            <UiFieldError v-if="message">{{ message }}</UiFieldError>
            <UiButton type="submit" :disabled="busy">Guardar cambio</UiButton>
          </form>
          <h3 class="font-semibold">Historial salarial</h3>
          <article v-for="(item, i) in current.history" :key="i" class="border-l-2 pl-3 text-sm">
            <strong>{{ soles(item.amount) }}</strong> · Desde {{ displayDate(item.from) }}
            <p class="wrap-anywhere">{{ item.reason }}</p>
            <p v-if="item.recorded" class="text-xs text-muted-foreground">{{ item.author }} · {{ limaTime(item.recorded) }}</p>
          </article>
        </div>
      </UiSheetContent>
    </UiSheet>
  </div>
</template>
