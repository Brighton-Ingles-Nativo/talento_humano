<script setup lang="ts">
import type { Stage } from '#shared/utils/openings'

definePageMeta({ layout: false })
if (!import.meta.dev) throw createError({ statusCode: 404 })
const branches = [{ id: '1', name: 'Planta principal' }, { id: '2', name: 'Oficina central' }]
function example(id: string, title: string, area: string, vacancies: number, status: Stage, requirements: string) {
  return {
    id, title, area, vacancies, status, requirements, branchId: id === '2' || id === '4' ? '2' : '1', branch: branches[id === '2' || id === '4' ? 1 : 0]!,
    createdAt: '2026-12-01T15:00:00Z', approvedAt: status === 'PENDIENTE' ? null : '2026-12-02T15:00:00Z',
    publishedAt: ['PUBLICADA', 'CERRADA'].includes(status) ? '2026-12-03T15:00:00Z' : null,
    closedAt: status === 'CERRADA' ? '2026-12-10T15:00:00Z' : null,
  }
}
const preview = { branches, openings: [
  example('1', 'Operario de producción', 'Producción', 20, 'PUBLICADA', 'Secundaria completa y disponibilidad para turnos rotativos.'),
  example('2', 'Analista de selección', 'Recursos Humanos', 2, 'PENDIENTE', 'Experiencia en entrevistas por competencias y procesos de selección masivos.'),
  example('3', 'Supervisor de calidad', 'Calidad', 1, 'APROBADA', 'Experiencia en control de calidad y gestión de equipos.'),
  example('4', 'Asistente contable', 'Contabilidad', 1, 'CERRADA', 'Estudios de contabilidad y manejo de hojas de cálculo.'),
  example('5', 'Auxiliar de almacén', 'Logística', 4, 'PUBLICADA', 'Experiencia en inventarios y recepción de productos.'),
  example('6', 'Técnico de mantenimiento', 'Mantenimiento', 3, 'PENDIENTE', 'Formación técnica en mantenimiento industrial.'),
] }
</script>

<template>
  <main class="mx-auto max-w-7xl space-y-6 p-4 sm:p-8">
    <header class="flex flex-wrap items-center justify-between gap-2">
      <UiBadge variant="outline" class="whitespace-normal">Vista previa · Datos ficticios · Los cambios se descartan al recargar</UiBadge>
      <AppThemeMenu />
    </header>
    <RecruitmentOpenings company-id="demo" :preview="preview" />
  </main>
</template>
