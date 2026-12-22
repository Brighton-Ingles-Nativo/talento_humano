<script setup lang="ts">
import { courseStates } from '#shared/utils/courses'
const props = defineProps<{ companyId: string, title: string }>()
const { token } = useAuth()
const { selected, remember, choose } = useCourseSelection(props.companyId)
const { data, refresh, error } = useFetch(`/api/rrhh/capacitaciones/courses/${props.companyId}` as const, {
  headers: { authorization: 'Bearer ' + token.value }, server: false,
})
const course = computed(() => data.value?.courses.find(c => c.id === selected.value))
watch(course, value => { if (value) remember(value.id) }, { immediate: true })
</script>

<template>
  <div class="min-w-0 space-y-5">
    <h1 class="text-2xl font-semibold tracking-tight">{{ title }}</h1>
    <UiButton v-if="error" variant="outline" @click="refresh()">Reintentar carga</UiButton>
    <UiSkeleton v-else-if="!data" class="h-40" />
    <UiEmpty v-else-if="!data.courses.length" class="border">
      <UiEmptyTitle>Primero crea un curso</UiEmptyTitle>
      <UiButton as-child><NuxtLink to="/capacitacion/cursos">Ir al catálogo</NuxtLink></UiButton>
    </UiEmpty>
    <template v-else>
      <div class="flex flex-wrap items-center gap-3 border-b pb-4">
        <UiLabel for="course-select">Curso</UiLabel>
        <UiSelect :model-value="course?.id" @update:model-value="v => choose(String(v))">
          <UiSelectTrigger id="course-select" class="w-full sm:max-w-md"><UiSelectValue placeholder="Selecciona un curso" /></UiSelectTrigger>
          <UiSelectContent><UiSelectItem v-for="c in data.courses" :key="c.id" :value="c.id">{{ c.title }}</UiSelectItem></UiSelectContent>
        </UiSelect>
        <UiBadge v-if="course" variant="secondary">{{ courseStates[course.status] }}</UiBadge>
      </div>
      <slot v-if="course" :course="course" :workers="data.workers" :reload="refresh" />
      <UiCard v-for="c in course ? [] : data.courses" :key="c.id" class="flex flex-row flex-wrap items-center gap-3 p-4">
        <div class="mr-auto"><strong>{{ c.title }}</strong><p class="text-sm text-muted-foreground">{{ c.category }} · {{ courseStates[c.status] }} · {{ c.enrollments.length }} asignados</p></div>
        <UiButton variant="outline" @click="choose(c.id)">Seleccionar</UiButton>
      </UiCard>
    </template>
  </div>
</template>
