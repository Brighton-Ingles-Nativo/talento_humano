import tailwindcss from '@tailwindcss/vite'

// Configuración compartida del sistema de Recursos Humanos multiempresa.

export default defineNuxtConfig({
  compatibilityDate: '2026-12-11',
  devtools: {
    enabled: true,

    timeline: {
      enabled: true,
    },
  },
  modules: ['shadcn-nuxt', '@nuxt/eslint'],
  css: ['vue-sonner/style.css', '~/assets/css/tailwind.css'],
  shadcn: {
    prefix: 'Ui',
    componentDir: './app/components/ui',
  },
  typescript: {
    strict: true,
  },
  runtimeConfig: {
    jwtSecret: '',
    jwtExpiresIn: '24h',
    jwtRememberExpiresIn: '30d',
    public: {
      socketUrl: '',
    },
  },
  nitro: {
    preset: 'node-server',
    experimental: {
      websocket: true,
    },
  },
  vite: {
    plugins: [tailwindcss()],
    server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.data/**', '**/uploads/**'] } },
  },
  app: {
    head: {
      title: 'Talento Humano · Palma del Río',
      htmlAttrs: { lang: 'es' },
      meta: [{ name: 'description', content: 'Gestión de Recursos Humanos de Palma del Río.' }],
    },
  },
})