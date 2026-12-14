<script setup lang="ts">
import type { Component } from 'vue'
import { ChevronRightIcon } from '@lucide/vue'
import { useSidebar } from '~/components/ui/sidebar'

const props = defineProps<{
  items: {
    title: string
    url: string
    icon: Component
    isActive?: boolean
    items?: { title: string, url: string }[]
  }[]
}>()

const route = useRoute()
const { setOpenMobile } = useSidebar()
const openGroups = reactive<Record<string, boolean>>(
  Object.fromEntries(props.items.map(item => [item.title, item.isActive ?? false])),
)

watch([() => route.path, () => props.items], () => {
  for (const item of props.items) {
    if (item.items?.some(child => child.url === route.path)) openGroups[item.title] = true
  }
}, { immediate: true })
</script>

<template>
  <UiSidebarGroup>
    <UiSidebarGroupLabel>Plataforma</UiSidebarGroupLabel>
    <UiSidebarMenu>
      <template v-for="item in items" :key="item.title">
        <UiCollapsible v-if="item.items?.length" v-model:open="openGroups[item.title]" as-child class="group/collapsible">
          <UiSidebarMenuItem>
            <UiCollapsibleTrigger as-child>
              <UiSidebarMenuButton :tooltip="item.title">
                <component :is="item.icon" aria-hidden="true" />
                <span>{{ item.title }}</span>
                <ChevronRightIcon class="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" aria-hidden="true" />
              </UiSidebarMenuButton>
            </UiCollapsibleTrigger>
            <UiCollapsibleContent>
              <UiSidebarMenuSub>
                <UiSidebarMenuSubItem v-for="child in item.items" :key="child.url">
                  <UiSidebarMenuSubButton as-child :is-active="route.path === child.url">
                    <NuxtLink :to="child.url" @click="setOpenMobile(false)">
                      <span>{{ child.title }}</span>
                    </NuxtLink>
                  </UiSidebarMenuSubButton>
                </UiSidebarMenuSubItem>
              </UiSidebarMenuSub>
            </UiCollapsibleContent>
          </UiSidebarMenuItem>
        </UiCollapsible>
        <UiSidebarMenuItem v-else>
          <UiSidebarMenuButton as-child :tooltip="item.title" :is-active="route.path === item.url">
            <NuxtLink :to="item.url" @click="setOpenMobile(false)">
              <component :is="item.icon" aria-hidden="true" />
              <span>{{ item.title }}</span>
            </NuxtLink>
          </UiSidebarMenuButton>
        </UiSidebarMenuItem>
      </template>
    </UiSidebarMenu>
  </UiSidebarGroup>
</template>
