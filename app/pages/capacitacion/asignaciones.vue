<script setup lang="ts">
definePageMeta({
  middleware: ['auth', to => navigateTo({
    path: '/capacitacion/cursos',
    query: to.query.curso ? { curso: to.query.curso, vista: 'usuarios' } : {},
  }, { replace: true })],
})
</script>

<template>
  <div />
</template>
