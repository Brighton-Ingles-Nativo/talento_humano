import type { InjectionKey, Ref } from 'vue'

export type Appearance = 'light' | 'dark' | 'system'
export const appearanceKey: InjectionKey<Ref<Appearance>> = Symbol('appearance')

export function resolveAppearance(preference: Appearance, prefersDark: boolean) {
  return preference === 'system' ? (prefersDark ? 'dark' : 'light') : preference
}

// Aplica el tema antes de pintar la página sin interpolar el contenido de la cookie.
export const appearanceScript = `(() => {
  const root = document.documentElement;
  const preference = root.dataset.appearance;
  const dark = preference === 'dark' || (preference === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  root.classList.toggle('dark', dark);
})()`
