<script setup lang="ts">
import { BookUserIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'

const props = defineProps<{ companyId: string, applicationId: string, authorized: boolean }>()
const emit = defineEmits<{ changed: [] }>()
const { token } = useAuth()
const busy = ref(false)
async function change() {
  if (busy.value) return
  busy.value = true
  try {
    await $fetch(`/api/rrhh/seleccion/applications/${props.companyId}/${props.applicationId}/talent`, {
      method: 'PATCH', headers: { authorization: `Bearer ${token.value}` }, body: { authorized: !props.authorized },
    })
    toast.success(props.authorized ? 'Autorización retirada' : 'Autorización registrada')
    emit('changed')
  }
  catch { toast.error('No se pudo actualizar la autorización. Actualiza la ficha.') }
  finally { busy.value = false }
}
</script>

<template>
  <UiAlertDialog>
    <UiAlertDialogTrigger as-child>
      <UiButton variant="outline" size="sm" :disabled="busy">
        <BookUserIcon /> {{ authorized ? 'Retirar autorización' : 'Registrar autorización del candidato' }}
      </UiButton>
    </UiAlertDialogTrigger>
    <UiAlertDialogContent>
      <UiAlertDialogHeader>
        <UiAlertDialogTitle>{{ authorized ? '¿Retirar la autorización?' : '¿El candidato autorizó futuras postulaciones?' }}</UiAlertDialogTitle>
        <UiAlertDialogDescription>
          {{ authorized ? 'Se conservará el historial, pero sus CV dejarán de estar disponibles para nuevas convocatorias.' : 'Confirma que el candidato autorizó conservar y reutilizar los datos y el CV de su última postulación en futuras convocatorias de la empresa.' }}
        </UiAlertDialogDescription>
      </UiAlertDialogHeader>
      <UiAlertDialogFooter>
        <UiAlertDialogCancel>Cancelar</UiAlertDialogCancel>
        <UiAlertDialogAction @click="change">{{ authorized ? 'Retirar autorización' : 'Confirmar autorización' }}</UiAlertDialogAction>
      </UiAlertDialogFooter>
    </UiAlertDialogContent>
  </UiAlertDialog>
</template>
