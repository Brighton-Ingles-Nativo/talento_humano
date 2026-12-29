<script setup lang="ts">
import { breakdown, cents, concepts, fields, money, soles, type Amounts, type Concept, type PayRow } from '#shared/utils/payroll'
import { displayDate } from '#shared/utils/tareo'
import { prettyMinutes } from '#shared/utils/attendance'

const props = defineProps<{ row: PayRow, editable: boolean, busy: boolean, error: string, period: string }>()
const emit = defineEmits<{ save: [amounts: Record<Concept, string>, note: string], close: [] }>()
const note = ref(props.row.note ?? '')
const amounts = reactive(Object.fromEntries(fields.map((key) => {
  const value = props.row.amounts?.[key] ?? (key === 'base' ? props.row.monthlyBase : 0)
  return [key, value === undefined ? '' : (value / 100).toFixed(2)]
})) as Record<Concept, string>)
const totals = computed(() => {
  const values = {} as Amounts
  for (const key of fields) {
    const n = cents(amounts[key])
    if (n === null) return null
    values[key] = n
  }
  return breakdown(values)
})
const groups = [
  { label: 'Ingresos adicionales', keys: ['overtime', 'bonus', 'commission'] },
  { label: 'Descuentos', keys: ['absence', 'delay', 'other'] },
] as const
function save() {
  if (props.editable && !props.busy && totals.value && totals.value.net >= 0) emit('save', { ...amounts }, note.value)
}
</script>

<template>
  <UiSheet :open="true" @update:open="v => { if (!v && !busy) emit('close') }">
    <UiSheetContent class="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
      <UiSheetHeader class="border-b pr-10">
        <UiSheetTitle>{{ row.name }}</UiSheetTitle>
        <UiSheetDescription>DNI {{ row.dni }} · {{ row.position }} · {{ row.area }} · {{ row.branch }}</UiSheetDescription>
      </UiSheetHeader>
      <form class="flex min-h-0 flex-1 flex-col" @submit.prevent="save">
        <div class="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          <section class="space-y-3 rounded-xl border bg-muted/30 p-4 text-sm">
            <h3 class="font-semibold">Tareo · {{ period }}</h3>
            <div class="grid grid-cols-2 gap-2">
              <span>{{ row.days }} días trabajados</span><span>{{ prettyMinutes(row.ordinary) }} ordinarias</span>
              <span>Extras · {{ prettyMinutes(row.extra) }}</span><span>Faltas · {{ row.absent }}</span>
              <span>Tardanzas · {{ row.late }} ({{ row.lateMinutes }} min)</span><span>Permisos · {{ row.permits }}</span>
              <span>Descanso médico · {{ row.medical }}</span><span>Vacaciones · {{ row.vacations ?? 0 }}</span>
            </div>
            <UiSeparator />
            <h3 class="font-semibold">Sueldo mensual y vigencia</h3>
            <div v-for="s in row.salaries" :key="s.from" class="flex flex-wrap justify-between gap-2">
              <span>{{ displayDate(s.from) }} – {{ displayDate(s.until) }}</span><strong>{{ soles(s.amount) }}</strong>
            </div>
          </section>
          <template v-if="editable || row.amounts">
            <UiField>
              <UiFieldLabel for="base">Sueldo del periodo (S/)</UiFieldLabel>
              <UiInput id="base" v-model="amounts.base" inputmode="decimal" required :readonly="!editable" placeholder="Importe correspondiente a estas fechas" />
              <UiFieldDescription v-if="editable">
                {{ row.monthlyBase !== undefined && !row.amounts ? 'Se propone el sueldo mensual vigente durante todo el periodo.' : 'Verifica la base correspondiente a este periodo.' }}
                Ingresa los ajustes en soles. El sistema no aplica tarifas, prorrateos ni retenciones automáticas.
              </UiFieldDescription>
            </UiField>
            <section v-for="group in groups" :key="group.label" class="space-y-3">
              <h3 class="text-sm font-semibold">{{ group.label }} (S/)</h3>
              <div v-for="key in group.keys" :key="key" class="flex items-center justify-between gap-2">
                <UiLabel :for="key">{{ concepts[key] }}</UiLabel>
                <UiInput :id="key" v-model="amounts[key]" inputmode="decimal" class="w-36 text-right tabular-nums" required :readonly="!editable" />
              </div>
            </section>
            <UiField v-if="editable || note">
              <UiFieldLabel for="note">Observaciones</UiFieldLabel>
              <UiTextarea id="note" v-model="note" maxlength="500" :readonly="!editable" />
            </UiField>
          </template>
          <p v-else class="text-sm text-muted-foreground">Cierre anterior sin importes registrados.</p>
        </div>
        <div v-if="editable || row.amounts" class="space-y-2 border-t p-4">
          <template v-if="totals">
            <div class="flex justify-between text-sm text-muted-foreground"><span>Ingresos adicionales</span>{{ money(totals.income) }}</div>
            <div class="flex justify-between text-sm text-muted-foreground"><span>Descuentos</span>{{ money(totals.deductions) }}</div>
            <div class="flex justify-between font-semibold"><span>Neto a pagar</span>{{ money(totals.net) }}</div>
          </template>
          <p v-if="!totals || totals.net < 0" role="alert" class="text-sm text-destructive">{{ totals ? 'Los descuentos superan los ingresos.' : 'Completa los importes con valores positivos o cero y hasta dos decimales.' }}</p>
          <p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
          <UiButton v-if="editable" type="submit" class="w-full" :disabled="busy || !totals || totals.net < 0">{{ busy ? 'Guardando…' : 'Confirmar importes' }}</UiButton>
        </div>
      </form>
    </UiSheetContent>
  </UiSheet>
</template>
