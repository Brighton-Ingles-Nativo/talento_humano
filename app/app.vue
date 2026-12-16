<script setup lang="ts">
import { useEventListener } from '@vueuse/core'
import { appearanceKey, appearanceScript, resolveAppearance, type Appearance } from '~/lib/appearance'

const preference = useCookie<Appearance>('rh_appearance', {
  default: () => 'system',
  decode: value => value === 'light' || value === 'dark' ? value : 'system',
  maxAge: 365 * 24 * 60 * 60,
  path: '/',
  sameSite: 'lax',
})
provide(appearanceKey, preference)
const prefersDark = ref(false)
const theme = computed(() => resolveAppearance(preference.value, prefersDark.value))

useHead({
  htmlAttrs: { 'data-appearance': preference },
  script: [{ key: 'appearance', innerHTML: appearanceScript, tagPriority: 'critical' }],
})
if (import.meta.client) {
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  prefersDark.value = media.matches
  useEventListener(media, 'change', () => { prefersDark.value = media.matches })
  watchEffect(() => { document.documentElement.classList.toggle('dark', theme.value === 'dark') })
}
</script>

<template>
  <div>
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
    <ClientOnly>
      <UiToaster :theme="theme" position="top-right" rich-colors close-button />
    </ClientOnly>
  </div>
</template>
