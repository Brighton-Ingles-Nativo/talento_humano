import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt(
  {
    ignores: ['server/generated/prisma/**', '.local/**'],
  },
  {
    name: 'project/shadcn-props',
    files: ['app/components/ui/**/*.vue'],
    rules: {
      // Los componentes de shadcn delegan sus props opcionales a los primitivos de Reka.
      'vue/require-default-prop': 'off',
    },
  },
)
