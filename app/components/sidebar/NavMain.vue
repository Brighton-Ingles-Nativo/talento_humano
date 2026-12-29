<script setup lang="ts">
import type { Component } from 'vue'
import { BriefcaseIcon, ChevronRightIcon, ClipboardCheckIcon, ContactIcon, GraduationCapIcon, HeartHandshakeIcon, WalletIcon } from '@lucide/vue'
import { useSidebar } from '~/components/ui/sidebar'

const props = defineProps<{ pendingCount?: number, inbox?: { survey: number, notice: number } }>()
function unread(url: string) {
  if (url === '/mis-encuestas') return props.inbox?.survey
  if (url === '/mis-comunicados') return props.inbox?.notice
  return 0
}

interface MenuModule {
  title: string
  icon: Component
  items: { title: string, url?: string }[]
}

const groups: { label: string, modules: MenuModule[] }[] = [
  {
    label: 'Recursos humanos',
    modules: [
      {
        title: 'Selección de personal',
        icon: BriefcaseIcon,
        items: [
          { title: 'Convocatorias', url: '/seleccion/convocatorias' },
          { title: 'Postulaciones', url: '/seleccion/postulaciones' },
          { title: 'Contrataciones', url: '/seleccion/contrataciones' },
          { title: 'Expediente laboral', url: '/seleccion/expediente' },
          { title: 'Banco de talentos', url: '/seleccion/banco-de-talentos' },
        ],
      },
      {
        title: 'Planillas',
        icon: WalletIcon,
        items: [
          { title: 'Horarios y turnos', url: '/planillas/horarios' },
          { title: 'Asistencia', url: '/planillas/asistencia' },
          { title: 'Tareo', url: '/planillas/tareo' },
          { title: 'Remuneraciones', url: '/planillas/remuneraciones' },
          { title: 'Periodos de pago', url: '/planillas/periodos-de-pago' },
          { title: 'Boletas de pago', url: '/planillas/boletas' },
          //{ title: 'Historial' },
        ],
      },
      { title: 'Capacitación', 
        icon: GraduationCapIcon, 
        items: [
          { title: 'Catálogo de cursos', url: '/capacitacion/cursos' },
          { title: 'Evaluaciones', url: '/capacitacion/evaluaciones' },
          { title: 'Seguimiento', url: '/capacitacion/seguimiento' },
        ] 
      },
      { title: 'Evaluación de desempeño', 
        icon: ClipboardCheckIcon, 
        items: [
          { title: 'Evaluaciones', url: '/desempeno' },
        ] 
      },
      { title: 'Bienestar', 
        icon: HeartHandshakeIcon, 
        items: [
          { title: 'Actividades', url: '/bienestar' }
        ] 
      },
      { title: 'Comunicación interna', 
        icon: ClipboardCheckIcon, 
        items: [
          { title: 'Encuestas de satisfacción', url: '/comunicacion/encuestas' },
          { title: 'Comunicados', url: '/comunicacion/comunicados' },
        ] 
      },
    ],
  },
  { 
    label: 'Gestión', 
    modules: [
      {
        title: 'Personal',
        icon: ContactIcon,
        items: [
          { title: 'Mi información laboral', url: '/mi-informacion' },
          { title: 'Mis cursos', url: '/mis-cursos' },
          { title: 'Mis encuestas', url: '/mis-encuestas' },
          { title: 'Mis comunicados', url: '/mis-comunicados' },
        ]
      } 
    ]
  },
]

const route = useRoute()
const { state, isMobile, setOpenMobile } = useSidebar()
const compact = computed(() => !isMobile.value && state.value === 'collapsed')
const modules = groups.flatMap(group => group.modules)
const activeModule = computed(() => modules.find(item => item.items.some(child => child.url === route.path)))
const expanded = ref<string>()

watch(() => route.path, () => {
  expanded.value = activeModule.value?.title
}, { immediate: true })
</script>

<template>
  <UiSidebarGroup v-for="group in groups" :key="group.label">
    <UiSidebarGroupLabel>{{ group.label }}</UiSidebarGroupLabel>
    <UiSidebarMenu>
      <UiSidebarMenuItem v-for="item in group.modules" :key="item.title">
        <UiDropdownMenu v-if="compact">
          <UiDropdownMenuTrigger as-child>
            <UiSidebarMenuButton :aria-label="item.title" :is-active="activeModule === item" :title="item.title">
              <component :is="item.icon" aria-hidden="true" />
            </UiSidebarMenuButton>
          </UiDropdownMenuTrigger>
          <UiDropdownMenuContent side="right" align="start" :side-offset="8" class="min-w-52">
            <UiDropdownMenuLabel>{{ item.title }}</UiDropdownMenuLabel>
            <UiDropdownMenuSeparator />
            <template v-for="child in item.items" :key="child.title">
              <UiDropdownMenuItem v-if="child.url" as-child>
                <NuxtLink :to="child.url" class="aria-[current=page]:bg-accent">
                  {{ child.title }}
                  <UiBadge v-if="unread(child.url)" class="ml-auto">{{ unread(child.url) }}</UiBadge>
                  <UiBadge v-if="child.url === '/seleccion/contrataciones' && pendingCount" class="ml-auto" title="Pendientes de contratación">{{ pendingCount }}</UiBadge>
                </NuxtLink>
              </UiDropdownMenuItem>
              <UiDropdownMenuItem v-else disabled>{{ child.title }}</UiDropdownMenuItem>
            </template>
            <UiDropdownMenuLabel v-if="!item.items.some(child => child.url)" class="text-muted-foreground text-xs">Próximamente</UiDropdownMenuLabel>
          </UiDropdownMenuContent>
        </UiDropdownMenu>
        <UiCollapsible v-else class="group/module" :open="expanded === item.title" @update:open="expanded = $event ? item.title : undefined">
          <UiCollapsibleTrigger as-child>
            <UiSidebarMenuButton :is-active="activeModule === item" :title="item.title">
              <component :is="item.icon" aria-hidden="true" />
              <span class="truncate">{{ item.title }}</span>
              <ChevronRightIcon class="ml-auto transition-transform group-data-[state=open]/module:rotate-90" aria-hidden="true" />
            </UiSidebarMenuButton>
          </UiCollapsibleTrigger>
          <UiCollapsibleContent>
            <UiSidebarMenuSub>
              <UiSidebarMenuSubItem v-for="child in item.items" :key="child.title">
                <UiSidebarMenuSubButton v-if="child.url" as-child :is-active="route.path === child.url">
                  <NuxtLink :to="child.url" @click="setOpenMobile(false)">
                    <span>{{ child.title }}</span>
                    <UiBadge v-if="unread(child.url)" class="ml-auto">{{ unread(child.url) }}</UiBadge>
                    <UiBadge v-if="child.url === '/seleccion/contrataciones' && pendingCount" class="ml-auto" title="Pendientes de contratación">{{ pendingCount }}</UiBadge>
                  </NuxtLink>
                </UiSidebarMenuSubButton>
                <UiSidebarMenuSubButton v-else as="button" disabled>{{ child.title }}</UiSidebarMenuSubButton>
              </UiSidebarMenuSubItem>
              <UiSidebarMenuSubItem v-if="!item.items.some(child => child.url)" class="text-muted-foreground px-2 py-1 text-xs">
                Próximamente
              </UiSidebarMenuSubItem>
            </UiSidebarMenuSub>
          </UiCollapsibleContent>
        </UiCollapsible>
      </UiSidebarMenuItem>
    </UiSidebarMenu>
  </UiSidebarGroup>
</template>
