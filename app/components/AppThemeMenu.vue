<script setup lang="ts">
import { MonitorIcon, MoonIcon, SunIcon } from '@lucide/vue'
import { appearanceKey, type Appearance } from '~/lib/appearance'

const preference = inject(appearanceKey)!
const options = {
  light: { label: 'Claro', icon: SunIcon },
  dark: { label: 'Oscuro', icon: MoonIcon },
  system: { label: 'Sistema', icon: MonitorIcon },
} satisfies Record<Appearance, { label: string, icon: typeof SunIcon }>
const selected = computed(() => options[preference.value])
</script>

<template>
  <UiDropdownMenu>
    <UiDropdownMenuTrigger as-child>
      <UiButton variant="ghost" size="icon-lg" :aria-label="'Cambiar tema. Actual: ' + selected.label" :title="'Tema: ' + selected.label">
        <component :is="selected.icon" aria-hidden="true" />
      </UiButton>
    </UiDropdownMenuTrigger>
    <UiDropdownMenuContent align="end" class="w-40">
      <UiDropdownMenuLabel>Apariencia</UiDropdownMenuLabel>
      <UiDropdownMenuSeparator />
      <UiDropdownMenuRadioGroup v-model="preference" aria-label="Tema">
        <UiDropdownMenuRadioItem v-for="(option, value) in options" :key="value" :value="value" class="cursor-pointer gap-2 py-2">
          <component :is="option.icon" aria-hidden="true" />
          {{ option.label }}
        </UiDropdownMenuRadioItem>
      </UiDropdownMenuRadioGroup>
    </UiDropdownMenuContent>
  </UiDropdownMenu>
</template>
