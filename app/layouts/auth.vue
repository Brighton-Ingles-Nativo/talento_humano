<template>
  <main class="relative flex min-h-svh items-center justify-center bg-muted/30 px-4 py-16 sm:px-6">
    <div class="absolute top-3 right-4 sm:right-6"><AppThemeMenu /></div>
    <div class="w-full max-w-md">
      <slot />
    </div>
  </main>
</template>
