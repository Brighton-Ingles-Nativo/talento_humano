<template>
  <div>
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
    <ClientOnly>
      <UiToaster position="top-right" rich-colors close-button />
    </ClientOnly>
  </div>
</template>
