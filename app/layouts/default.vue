<script setup lang="ts">
const route = useRoute()
const { isLoggedIn } = useAuth()
const sidebarOpen = useCookie<boolean>('sidebar_state', { default: () => true, readonly: true })
const title = computed(() => typeof route.meta.title === 'string' ? route.meta.title : 'Talento Humano')
</script>

<template>
  <div>
    <UiSidebarProvider v-if="isLoggedIn" :default-open="sidebarOpen !== false">
      <AppSidebar />
      <UiSidebarInset class="min-w-0">
        <header class="flex h-16 shrink-0 items-center gap-2 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
          <div class="flex min-w-0 items-center gap-2 px-4">
            <UiSidebarTrigger class="-ml-1" aria-label="Abrir o cerrar navegación" />
            <UiSeparator orientation="vertical" class="mr-2 data-[orientation=vertical]:h-4" />
            <UiBreadcrumb aria-label="Ruta de navegación" class="min-w-0">
              <UiBreadcrumbList class="flex-nowrap">
                <UiBreadcrumbItem class="hidden md:block">
                  <UiBreadcrumbLink as-child><NuxtLink to="/dashboard">Talento Humano</NuxtLink></UiBreadcrumbLink>
                </UiBreadcrumbItem>
                <UiBreadcrumbSeparator class="hidden md:block" />
                <UiBreadcrumbItem class="min-w-0">
                  <UiBreadcrumbPage class="truncate">{{ title }}</UiBreadcrumbPage>
                </UiBreadcrumbItem>
              </UiBreadcrumbList>
            </UiBreadcrumb>
          </div>
          <div class="ml-auto pr-4"><AppThemeMenu /></div>
        </header>
        <div class="flex min-w-0 flex-1 flex-col gap-4 p-4 pt-0">
          <slot />
        </div>
      </UiSidebarInset>
    </UiSidebarProvider>
  </div>
</template>
