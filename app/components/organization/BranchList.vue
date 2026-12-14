<script setup lang="ts">
import type { Branch } from '#shared/types/company'
import { MapPinIcon, PencilIcon, PlusIcon, SearchIcon } from '@lucide/vue'
import { Badge as UiBadge } from '~/components/ui/badge'
const props = defineProps<{ companyId: string, branches: Branch[] }>()
const emit = defineEmits<{ changed: [] }>()
const rows = computed(() => props.branches)
const { search, state, page, pageSize, filtered, visible } = useOrganizationList(rows, branch => `${branch.code} ${branch.name} ${branch.address ?? ''} ${branch.district ?? ''}`)
const dialog = ref(false)
const editing = ref<Branch>()
function open(branch?: Branch) { editing.value = branch; dialog.value = true }
function saved() { dialog.value = false; emit('changed') }
</script>

<template>
  <section class="space-y-5" aria-labelledby="branches-heading">
    <header class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div class="space-y-2"><h2 id="branches-heading" class="text-lg font-semibold">Sedes de la empresa</h2><p class="text-sm text-muted-foreground">Registra las ubicaciones de esta empresa y señala su sede principal, si corresponde.</p></div>
      <UiButton class="shrink-0" @click="open()"><PlusIcon aria-hidden="true" /> Nueva sede</UiButton>
    </header>
    <template v-if="branches.length">
      <div class="flex flex-col gap-3 sm:flex-row">
        <div class="min-w-0 flex-1 sm:max-w-md">
          <UiLabel for="branch-search" class="sr-only">Buscar sedes</UiLabel>
          <UiInputGroup>
            <UiInputGroupInput id="branch-search" v-model="search" placeholder="Buscar por nombre, código o dirección…" />
            <UiInputGroupAddon><SearchIcon class="size-4" aria-hidden="true" /></UiInputGroupAddon>
          </UiInputGroup>
        </div>
        <UiLabel for="branch-filter" class="sr-only">Filtrar sedes por estado</UiLabel>
        <UiSelect v-model="state">
          <UiSelectTrigger id="branch-filter" class="w-full sm:w-44"><UiSelectValue placeholder="Todos los estados" /></UiSelectTrigger>
          <UiSelectContent>
            <UiSelectItem value="all">Todos los estados</UiSelectItem>
            <UiSelectItem value="active">Activas</UiSelectItem>
            <UiSelectItem value="inactive">Inactivas</UiSelectItem>
          </UiSelectContent>
        </UiSelect>
      </div>
      <div class="overflow-hidden rounded-xl border">
        <UiTable>
          <UiTableHeader><UiTableRow><UiTableHead class="pl-4">Sede</UiTableHead><UiTableHead>Código</UiTableHead><UiTableHead>Ubicación</UiTableHead><UiTableHead>Estado</UiTableHead><UiTableHead class="pr-4 text-right"><span class="sr-only">Acciones</span></UiTableHead></UiTableRow></UiTableHeader>
          <UiTableBody>
            <UiTableRow v-for="branch in visible" :key="branch.id">
              <UiTableCell class="min-w-44 py-4 pl-4"><p class="font-medium">{{ branch.name }}</p><UiBadge v-if="branch.isMain" variant="outline" class="mt-1">Principal</UiBadge></UiTableCell>
              <UiTableCell>{{ branch.code }}</UiTableCell>
              <UiTableCell class="min-w-56 whitespace-normal"><p>{{ branch.address || 'Sin dirección registrada' }}</p><p v-if="branch.district || branch.province || branch.department" class="mt-1 text-sm text-muted-foreground">{{ [branch.district, branch.province, branch.department].filter(Boolean).join(', ') }}</p></UiTableCell>
              <UiTableCell><UiBadge :variant="branch.active ? 'secondary' : 'outline'">{{ branch.active ? 'Activa' : 'Inactiva' }}</UiBadge></UiTableCell>
              <UiTableCell class="pr-4 text-right"><UiButton variant="ghost" :aria-label="`Editar sede ${branch.name}`" @click="open(branch)"><PencilIcon aria-hidden="true" /> Editar</UiButton></UiTableCell>
            </UiTableRow>
            <UiTableRow v-if="!filtered.length"><UiTableCell :colspan="5" class="py-12 text-center text-muted-foreground">No hay sedes que coincidan con la búsqueda.</UiTableCell></UiTableRow>
          </UiTableBody>
        </UiTable>
      </div>
      <OrganizationListPagination v-model="page" :total="filtered.length" :page-size="pageSize" />
    </template>
    <div v-else class="flex flex-col items-center gap-4 rounded-xl border border-dashed px-6 py-12 text-center">
      <MapPinIcon class="size-8 text-muted-foreground" aria-hidden="true" />
      <div class="space-y-2"><h3 class="font-semibold">Esta empresa aún no tiene sedes</h3><p class="max-w-md text-sm text-muted-foreground">Puedes agregarlas ahora o completar esta información más adelante.</p></div>
      <UiButton variant="outline" @click="open()">Agregar primera sede</UiButton>
    </div>
    <OrganizationBranchDialog v-if="dialog" :company-id="companyId" :branch="editing" @close="dialog = false" @saved="saved" />
  </section>
</template>
