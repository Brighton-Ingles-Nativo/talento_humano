<script setup lang="ts">
import type { BranchArea, CompanyDetail } from '#shared/types/company'
import { PencilIcon, PlusIcon, Trash2Icon, UsersRoundIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'

const props = defineProps<{ companyId: string, branches: CompanyDetail['branches'] }>()
const emit = defineEmits<{ changed: [] }>()
const { token } = useAuth()
const route = useRoute()
const branchId = ref(props.branches.find(b => b.id === route.query.branch)?.id ?? props.branches[0]?.id ?? '')
const branch = computed(() => props.branches.find(b => b.id === branchId.value))
const titles = { create: 'Nueva área', rename: 'Editar área', delete: 'Eliminar área' }
const action = ref<keyof typeof titles>('create')
const current = ref<BranchArea>()
const name = ref('')
const open = ref(false)
const busy = ref(false)
const message = ref('')

function show(mode: keyof typeof titles, area?: BranchArea) {
  action.value = mode
  current.value = area
  name.value = area?.name ?? ''
  message.value = ''
  open.value = true
}

async function save() {
  if (busy.value || !branch.value) return
  busy.value = true
  message.value = ''
  try {
    await $fetch(`/api/core/companies/${props.companyId}/branches/${branchId.value}/areas`, {
      method: 'POST', headers: { authorization: 'Bearer ' + token.value },
      body: { action: action.value, name: name.value, id: current.value?.id },
    })
    open.value = false
    toast.success(action.value === 'delete' ? 'Área eliminada.' : 'Área guardada.')
    emit('changed')
  }
  catch (error) {
    message.value = (error as { data?: { message?: string } }).data?.message || 'No se pudo guardar el cambio.'
  }
  finally { busy.value = false }
}
</script>

<template>
  <UiEmpty v-if="!branches.length" class="border">
    <UiEmptyTitle>Registra una sede para crear áreas</UiEmptyTitle>
  </UiEmpty>
  <div v-else class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <UiSelect v-model="branchId">
        <UiSelectTrigger aria-label="Sede" class="w-full sm:w-80"><UiSelectValue /></UiSelectTrigger>
        <UiSelectContent>
          <UiSelectItem v-for="b in branches" :key="b.id" :value="b.id">{{ b.name }} · {{ b.code }}</UiSelectItem>
        </UiSelectContent>
      </UiSelect>
      <UiButton @click="show('create')"><PlusIcon /> Nueva área</UiButton>
    </div>
    <UiEmpty v-if="!branch?.areas.length" class="border">
      <UiEmptyTitle>Esta sede aún no tiene áreas</UiEmptyTitle>
    </UiEmpty>
    <ul v-else class="divide-y rounded-xl border bg-card">
      <li v-for="area in branch.areas" :key="area.id" class="flex items-center gap-2 px-4 py-3">
        <div class="mr-auto flex min-w-0 flex-wrap items-center gap-2">
          <span class="text-sm font-medium wrap-anywhere">{{ area.name }}</span>
          <UiBadge variant="secondary" title="Usuarios con contrato vigente en esta área">
            <UsersRoundIcon aria-hidden="true" />
            {{ area.userCount }} {{ area.userCount === 1 ? 'usuario' : 'usuarios' }}
          </UiBadge>
        </div>
        <UiButton variant="outline" size="sm" @click="show('rename', area)"><PencilIcon /> Editar</UiButton>
        <UiButton variant="ghost" size="icon" :aria-label="'Eliminar ' + area.name" @click="show('delete', area)"><Trash2Icon /></UiButton>
      </li>
    </ul>
    <UiDialog v-model:open="open">
      <UiDialogContent>
        <UiDialogHeader>
          <UiDialogTitle>{{ titles[action] }} · {{ branch?.name }}</UiDialogTitle>
          <UiDialogDescription v-if="action === 'delete'">¿Eliminar «{{ name }}» de esta sede? Solo se pueden eliminar áreas sin registros vinculados.</UiDialogDescription>
          <UiDialogDescription v-else-if="action === 'rename'">El cambio se aplicará también a las convocatorias, contratos y horarios vinculados.</UiDialogDescription>
          <UiDialogDescription v-else>El nombre debe ser único en esta sede.</UiDialogDescription>
        </UiDialogHeader>
        <form class="space-y-4" @submit.prevent="save">
          <UiField v-if="action !== 'delete'">
            <UiFieldLabel for="area-name">Nombre del área</UiFieldLabel>
            <UiInput id="area-name" v-model="name" required maxlength="120" />
          </UiField>
          <p v-if="message" role="alert" class="text-sm text-destructive">{{ message }}</p>
          <UiDialogFooter>
            <UiButton type="button" variant="outline" :disabled="busy" @click="open = false">Cancelar</UiButton>
            <UiButton type="submit" :variant="action === 'delete' ? 'destructive' : 'default'" :disabled="busy || !name.trim()">
              {{ action === 'delete' ? 'Eliminar' : 'Guardar' }}
            </UiButton>
          </UiDialogFooter>
        </form>
      </UiDialogContent>
    </UiDialog>
  </div>
</template>
