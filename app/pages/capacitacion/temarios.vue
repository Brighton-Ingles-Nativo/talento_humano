<script setup lang="ts">
definePageMeta({
  middleware: ['auth', to => navigateTo({ path: '/capacitacion/cursos', query: to.query }, { replace: true })],
})
</script>

<template>
  <UiSkeleton class="h-40" />
</template>
