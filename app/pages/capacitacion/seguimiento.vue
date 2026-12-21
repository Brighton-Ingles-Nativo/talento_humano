<script setup lang="ts">
definePageMeta({ middleware: 'auth', title: 'Seguimiento del aprendizaje' })
useHead({ title: 'Seguimiento del aprendizaje · Talento Humano' })
const { activeCompany, status, error } = useCompanies()
</script>

<template>
  <div v-if="activeCompany" class="min-w-0">
    <TrainingCourseWorkspace :key="activeCompany.id" v-slot="{ course }" :company-id="activeCompany.id" title="Seguimiento del aprendizaje">
      <TrainingTracking :key="course.id" :company-id="activeCompany.id" :course-id="course.id" :title="course.title" />
    </TrainingCourseWorkspace>
  </div>
  <p v-else-if="error" role="alert">No se pudieron cargar las empresas.</p>
  <UiEmpty v-else-if="status === 'success'"><UiEmptyTitle>Selecciona una empresa activa</UiEmptyTitle></UiEmpty>
  <UiSkeleton v-else class="h-40" />
</template>
