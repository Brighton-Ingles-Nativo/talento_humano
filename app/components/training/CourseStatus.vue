<script setup lang="ts">
import { ChevronDownIcon } from '@lucide/vue'
import { courseStates } from '#shared/utils/courses'

defineProps<{ status: string, title: string, busy: boolean }>()
defineEmits<{ change: [value: string] }>()
</script>

<template>
  <UiDropdownMenu>
    <UiDropdownMenuTrigger as-child>
      <UiButton variant="outline" size="sm" :disabled="busy" :aria-label="'Cambiar estado de ' + title + ', ' + courseStates[status]">
        {{ courseStates[status] }} <ChevronDownIcon />
      </UiButton>
    </UiDropdownMenuTrigger>
    <UiDropdownMenuContent align="end">
      <UiDropdownMenuLabel>Cambiar estado</UiDropdownMenuLabel>
      <UiDropdownMenuItem v-for="(label, key) in courseStates" :key="key" :disabled="key === status" @select="$emit('change', String(key))">
        {{ label }}
      </UiDropdownMenuItem>
    </UiDropdownMenuContent>
  </UiDropdownMenu>
</template>
