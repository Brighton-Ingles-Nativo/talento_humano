<script setup lang="ts">
defineProps<{ total: number, pageSize: number }>()
const page = defineModel<number>({ required: true })
</script>

<template>
  <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <p class="text-sm text-muted-foreground" aria-live="polite">{{ total }} {{ total === 1 ? 'registro' : 'registros' }}<template v-if="total > pageSize"> · Página {{ page }} de {{ Math.ceil(total / pageSize) }}</template></p>
    <UiPagination v-if="total > pageSize" v-slot="{ page: current }" v-model:page="page" :total="total" :items-per-page="pageSize" :sibling-count="1" class="mx-0 w-auto" aria-label="Paginación de registros">
      <UiPaginationContent v-slot="{ items }">
        <UiPaginationPrevious aria-label="Página anterior" />
        <template v-for="(item, index) in items" :key="index">
          <UiPaginationItem v-if="item.type === 'page'" :value="item.value" :is-active="item.value === current" :aria-label="`Página ${item.value}`">{{ item.value }}</UiPaginationItem>
          <UiPaginationEllipsis v-else />
        </template>
        <UiPaginationNext aria-label="Página siguiente" />
      </UiPaginationContent>
    </UiPagination>
  </div>
</template>
