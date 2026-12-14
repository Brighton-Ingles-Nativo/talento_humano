export default defineNuxtRouteMiddleware(async () => {
  const { initAuth, isLoggedIn } = useAuth()
  await initAuth()
  
  // Si ya está logueado, redirigir al dashboard
  if (isLoggedIn.value) {
    return navigateTo('/dashboard')
  }
})
