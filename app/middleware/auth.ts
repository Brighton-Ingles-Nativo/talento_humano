export default defineNuxtRouteMiddleware(async () => {
  const { initAuth, isLoggedIn } = useAuth()
  await initAuth()
  
  // Verificar autenticación
  if (!isLoggedIn.value) {
    return navigateTo('/login')
  }
})
