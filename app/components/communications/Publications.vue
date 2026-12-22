<script setup lang="ts">
import { PlusIcon, RefreshCwIcon, PaperclipIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { limaTime } from '#shared/utils/interviews'
import { priorities, type SurveyItem, type NoticeFile } from '#shared/utils/communications'

const props = defineProps<{ companyId: string, title: string, manage: boolean, survey: boolean }>()
const { token } = useAuth()
const headers = { authorization: 'Bearer ' + token.value }
const url = `/api/rrhh/comunicaciones/${props.companyId}` as const
const kind = props.survey ? 'survey' : 'notice'
const { data, refresh, status, error } = useFetch(url, {
  headers, server: false, query: { kind, view: props.manage ? 'manage' : 'mine' },
})
type Post = NonNullable<typeof data.value>['posts'][number]
const selected = ref('')
const current = computed(() => data.value?.posts.find(p => p.id === selected.value))
const tab = ref('list')
const creating = ref(false)
const busy = ref(false)
const message = ref('')
const query = ref('')
const filters = reactive({ branch: '*', area: '*', position: '*' })
const labels = { branch: 'Sedes', area: 'Áreas', position: 'Cargos' }
const chosen = ref<string[]>([])
const workers = computed(() => data.value?.workers ?? [])
const available = computed(() => workers.value.filter(w =>
  (Object.keys(filters) as (keyof typeof filters)[]).every(k => filters[k] === '*' || w[k] === filters[k])
  && (w.name + ' ' + w.dni).toLowerCase().includes(query.value.trim().toLowerCase())))
const all = computed(() => !!available.value.length && available.value.every(w => chosen.value.includes(w.id)))
function choose(ids: string[], add: boolean) {
  const set = new Set(chosen.value)
  for (const id of ids) {
    if (add) set.add(id)
    else set.delete(id)
  }
  chosen.value = [...set]
}
const form = reactive({ title: '', content: '', start: '', end: '', priority: 'Normal', anonymous: false, activity: '*' })
const items = ref<SurveyItem[]>([])
const bank = computed(() => Array.from(new Map(data.value?.posts.flatMap(p => p.questions.map(q => [JSON.stringify(q), q] as const))).values()))
const files = ref<File[]>([])
const answers = ref<string[]>([])
const closed = (p: Post) => !!p.end && Date.parse(p.end) <= Date.now()
const pending = computed(() => data.value?.posts.filter(p => !p.done && !closed(p)).length ?? 0)
function create() {
  Object.assign(form, { title: '', content: '', start: '', end: '', priority: 'Normal', anonymous: false, activity: '*' })
  Object.assign(filters, { branch: '*', area: '*', position: '*' })
  items.value = props.survey ? [{ prompt: '', type: 'scale', options: [] }] : []
  chosen.value = []
  files.value = []
  query.value = ''
  selected.value = ''
  message.value = ''
  creating.value = true
  tab.value = 'list'
}
function open(p: Post) {
  selected.value = p.id
  message.value = ''
  tab.value = 'list'
  answers.value = p.questions.map(() => '')
}
async function send() {
  if (busy.value) return
  busy.value = true
  message.value = ''
  try {
    if (creating.value) {
      const body = new FormData()
      const fields = { ...form, kind, activity: form.activity === '*' ? '' : form.activity, employees: chosen.value.join(','), questions: JSON.stringify(items.value) }
      for (const [key, value] of Object.entries(fields)) body.set(key, String(value))
      for (const file of files.value) body.append('files', file)
      await $fetch(url, { method: 'POST', headers, body })
      toast.success(form.start && Date.parse(form.start + ':00-05:00') > Date.now() ? 'Publicación programada' : 'Publicación enviada')
    }
    else {
      await $fetch(url + '/' + selected.value, { method: 'POST', headers, body: { action: props.survey ? 'answer' : 'read', answers: answers.value } })
      toast.success(props.survey ? 'Respuestas enviadas' : 'Lectura confirmada')
    }
    selected.value = ''
    creating.value = false
    await Promise.all([refresh(), refreshNuxtData('pending-communications')])
  }
  catch (e) { message.value = (e as { data?: { message?: string } }).data?.message ?? 'No se pudo guardar.' }
  finally { busy.value = false }
}
async function download(file: NoticeFile) {
  try {
    const blob = await $fetch<Blob>(`${url}/${selected.value}`, { headers, query: { file: file.id }, responseType: 'blob' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = file.name
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }
  catch { toast.error('No se pudo descargar el archivo.') }
}
function distribution(i: number, option: string) {
  const responses = current.value?.responses ?? []
  const count = responses.filter(r => r.answers[i] === option).length
  return { count, percent: responses.length ? Math.round(count * 100 / responses.length) : 0 }
}
</script>

<template>
  <div class="min-w-0 space-y-4">
    <header class="flex flex-wrap items-center gap-2">
      <h1 class="mr-auto text-2xl font-semibold">{{ title }}</h1>
      <UiBadge v-if="!manage && data" variant="secondary">{{ pending }} pendientes</UiBadge>
      <UiButton variant="outline" size="icon" aria-label="Actualizar" :disabled="status === 'pending'" @click="refresh()"><RefreshCwIcon /></UiButton>
      <UiButton v-if="manage && data && !creating" @click="create"><PlusIcon /> {{ survey ? 'Nueva encuesta' : 'Nuevo comunicado' }}</UiButton>
    </header>
    <p v-if="error" role="alert">{{ error.statusCode === 403 ? 'Acceso no disponible en esta empresa.' : 'No se pudieron cargar los datos.' }}</p>
    <UiSkeleton v-else-if="!data" class="h-40" />
    <form v-else-if="creating" class="space-y-4" @submit.prevent="send">
      <UiTabs v-model="tab" class="gap-4">
        <UiTabsList>
          <UiTabsTrigger value="list">{{ survey ? 'Encuesta' : 'Comunicado' }}</UiTabsTrigger>
          <UiTabsTrigger value="people">Destinatarios ({{ chosen.length }})</UiTabsTrigger>
        </UiTabsList>
        <UiTabsContent value="list" class="space-y-4">
          <UiCard class="grid gap-4 p-4 sm:grid-cols-2">
            <UiField class="sm:col-span-2"><UiFieldLabel for="title">Título</UiFieldLabel><UiInput id="title" v-model="form.title" required maxlength="160" /></UiField>
            <UiField class="sm:col-span-2"><UiFieldLabel for="content">{{ survey ? 'Introducción (opcional)' : 'Mensaje' }}</UiFieldLabel><UiTextarea id="content" v-model="form.content" :required="!survey" maxlength="10000" /></UiField>
            <UiField><UiFieldLabel for="start">Publicar el (hora de Lima)</UiFieldLabel><UiInput id="start" v-model="form.start" type="datetime-local" /><UiFieldDescription>Deja la fecha vacía para publicar de inmediato.</UiFieldDescription></UiField>
            <template v-if="survey">
              <UiField><UiFieldLabel for="end">Cierre (hora de Lima)</UiFieldLabel><UiInput id="end" v-model="form.end" type="datetime-local" required /></UiField>
              <UiField><UiFieldLabel>Actividad de bienestar</UiFieldLabel><UiSelect v-model="form.activity"><UiSelectTrigger class="w-full"><UiSelectValue /></UiSelectTrigger>
                <UiSelectContent><UiSelectItem value="*">Sin vincular</UiSelectItem><UiSelectItem v-for="a in data.activities" :key="a.id" :value="a.id">{{ a.title }}</UiSelectItem></UiSelectContent>
              </UiSelect></UiField>
              <label class="flex items-center gap-2 text-sm"><UiCheckbox v-model="form.anonymous" /> Respuestas anónimas</label>
            </template>
            <template v-else>
              <UiField><UiFieldLabel>Prioridad</UiFieldLabel><UiSelect v-model="form.priority"><UiSelectTrigger class="w-full"><UiSelectValue /></UiSelectTrigger>
                <UiSelectContent><UiSelectItem v-for="p in priorities" :key="p" :value="p">{{ p }}</UiSelectItem></UiSelectContent>
              </UiSelect></UiField>
              <UiField class="sm:col-span-2"><UiFieldLabel for="files">Adjuntos</UiFieldLabel>
                <UiInput id="files" type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp" @change="files = Array.from(($event.target as HTMLInputElement).files ?? [])" />
                <UiFieldDescription>Hasta 5 PDF o imágenes de 10 MB cada uno. {{ files.map(f => f.name).join(', ') }}</UiFieldDescription>
              </UiField>
            </template>
          </UiCard>
          <template v-if="survey">
            <UiCard v-for="(q,i) in items" :key="i" class="gap-3 p-4">
              <div class="flex flex-wrap items-center gap-2">
                <strong class="mr-auto">Pregunta {{ i + 1 }}</strong>
                <UiSelect v-model="q.type" @update:model-value="q.options = []"><UiSelectTrigger aria-label="Tipo de pregunta"><UiSelectValue /></UiSelectTrigger>
                  <UiSelectContent><UiSelectItem value="scale">Escala de satisfacción</UiSelectItem><UiSelectItem value="choice">Alternativas</UiSelectItem><UiSelectItem value="text">Texto libre</UiSelectItem></UiSelectContent>
                </UiSelect>
                <UiButton type="button" variant="ghost" @click="items.splice(i, 1)">Quitar</UiButton>
              </div>
              <UiInput v-model="q.prompt" required maxlength="500" placeholder="Escribe la pregunta" aria-label="Pregunta" />
              <UiTextarea v-if="q.type === 'choice'" :model-value="q.options.join('\n')" placeholder="Una alternativa por línea" aria-label="Alternativas" @update:model-value="v => q.options = String(v).split('\n')" />
              <p v-if="q.type === 'scale'" class="text-sm text-muted-foreground">5 niveles desde muy insatisfecho hasta muy satisfecho.</p>
            </UiCard>
            <div class="flex flex-wrap gap-2">
              <UiButton type="button" variant="outline" @click="items.push({ type: 'scale', prompt: '', options: [] })">Agregar pregunta</UiButton>
              <UiSelect v-if="bank.length" model-value="" @update:model-value="v => { const q = bank[Number(v)]; if (q) items.push({ ...q, options: [...q.options] }) }">
                <UiSelectTrigger><UiSelectValue placeholder="Reutilizar pregunta" /></UiSelectTrigger>
                <UiSelectContent><UiSelectItem v-for="(q,i) in bank" :key="i" :value="String(i)">{{ q.prompt }}</UiSelectItem></UiSelectContent>
              </UiSelect>
            </div>
          </template>
        </UiTabsContent>
        <UiTabsContent value="people" class="space-y-3">
          <div class="flex flex-wrap gap-2">
            <UiInput v-model="query" placeholder="Nombre o DNI" aria-label="Buscar trabajador" class="min-w-48 flex-1" />
            <UiSelect v-for="(label,key) in labels" :key="key" v-model="filters[key]">
              <UiSelectTrigger :aria-label="label"><UiSelectValue /></UiSelectTrigger>
              <UiSelectContent><UiSelectItem value="*">{{ label }} · Todos</UiSelectItem><UiSelectItem v-for="v in new Set(workers.map(w => w[key]))" :key="v" :value="v">{{ v }}</UiSelectItem></UiSelectContent>
            </UiSelect>
          </div>
          <label class="flex items-center gap-2 text-sm"><UiCheckbox :model-value="all" @update:model-value="v => choose(available.map(w => w.id), !!v)" /> Seleccionar resultados ({{ available.length }})</label>
          <label v-for="w in available" :key="w.id" class="flex items-center gap-3 border-b pb-3 text-sm">
            <UiCheckbox :model-value="chosen.includes(w.id)" @update:model-value="v => choose([w.id], !!v)" />
            <span><strong>{{ w.name }}</strong> · {{ w.dni }}<br>{{ w.branch }} / {{ w.area }} / {{ w.position }}</span>
          </label>
        </UiTabsContent>
      </UiTabs>
      <UiFieldError v-if="message">{{ message }}</UiFieldError>
      <div class="flex flex-wrap justify-end gap-2">
        <UiButton type="button" variant="outline" :disabled="busy" @click="creating = false">Cancelar</UiButton>
        <UiButton v-if="tab === 'list'" type="button" @click="tab = 'people'">Elegir destinatarios</UiButton>
        <UiButton v-else type="submit" :disabled="busy || !chosen.length">{{ form.start ? 'Programar' : 'Publicar' }} ({{ chosen.length }})</UiButton>
      </div>
    </form>
    <UiEmpty v-else-if="!data.posts.length" class="border"><UiEmptyTitle>{{ survey ? 'Sin encuestas' : 'Sin comunicados' }}</UiEmptyTitle></UiEmpty>
    <template v-else>
      <UiCard v-for="post in data.posts" :key="post.id" class="flex flex-row flex-wrap items-center gap-3 p-4">
        <div class="mr-auto space-y-1">
          <strong class="wrap-anywhere">{{ post.title }}</strong>
          <p class="text-sm text-muted-foreground">{{ limaTime(post.start) }} {{ post.end ? ' · Cierre ' + limaTime(post.end) : '' }}</p>
          <p v-if="post.activity" class="text-sm">{{ post.activity.title }}</p>
        </div>
        <UiBadge v-if="!survey" :variant="post.priority === 'Urgente' ? 'destructive' : 'secondary'">{{ post.priority }}</UiBadge>
        <UiBadge v-else variant="outline">{{ post.anonymous ? 'Anónima' : 'Identificada' }}</UiBadge>
        <UiBadge v-if="manage" variant="secondary">{{ Date.parse(post.start) > Date.now() ? 'Programada' : closed(post) ? 'Cerrada' : 'Publicada' }} · {{ post.done }}/{{ post.total }} {{ survey ? 'respuestas' : 'lecturas' }}</UiBadge>
        <UiBadge v-else variant="secondary">{{ post.done ? survey ? 'Respondida' : 'Leído' : closed(post) ? 'Cerrada' : 'Pendiente' }}</UiBadge>
        <UiButton size="sm" @click="open(post)">{{ manage ? survey ? 'Ver resultados' : 'Seguimiento' : survey && !post.done && !closed(post) ? 'Responder' : 'Ver detalle' }}</UiButton>
      </UiCard>
    </template>
    <UiSheet :open="!!current && !creating" @update:open="v => { if (!v && !busy) selected = '' }">
      <UiSheetContent v-if="current" class="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
        <UiSheetHeader class="border-b pr-10">
          <UiSheetTitle>{{ current.title }}</UiSheetTitle>
          <UiSheetDescription>{{ limaTime(current.start) }} · {{ survey ? current.anonymous ? 'Encuesta anónima' : 'Encuesta identificada' : current.priority }}</UiSheetDescription>
        </UiSheetHeader>
        <div class="min-h-0 space-y-4 overflow-y-auto p-5 wrap-anywhere">
          <p class="whitespace-pre-wrap">{{ current.content }}</p>
          <UiButton v-for="f in current.files" :key="f.id" variant="outline" class="h-auto whitespace-normal" @click="download(f)"><PaperclipIcon /> {{ f.name }}</UiButton>
          <template v-if="manage">
            <strong>{{ current.done }} de {{ current.total }} {{ survey ? 'respuestas' : 'lecturas confirmadas' }} · {{ current.total - current.done }} pendientes</strong>
            <UiCard v-for="(q,i) in current.questions" :key="i" class="gap-3 p-4">
              <strong>{{ q.prompt }}</strong>
              <div v-for="option in q.options" :key="option">
                <div class="flex justify-between gap-2"><span>{{ option }}</span><span>{{ distribution(i, option).count }} · {{ distribution(i, option).percent }}%</span></div>
                <div class="mt-1 h-2 rounded bg-muted"><div class="h-full rounded bg-primary" :style="{ width: distribution(i, option).percent + '%' }" /></div>
              </div>
              <template v-if="q.type === 'text'">
                <p v-for="(response,n) in current.responses" :key="n" class="rounded-md bg-muted p-2 whitespace-pre-wrap">{{ response.answers[i] }}</p>
              </template>
            </UiCard>
            <template v-if="!current.anonymous">
              <h3 class="font-semibold">Destinatarios</h3>
              <div v-for="r in current.recipients" :key="r.employeeId" class="space-y-2 border-b pb-3">
                <div class="flex justify-between gap-2"><span>{{ r.employee.fullName }}</span><UiBadge variant="outline">{{ r.readAt ? limaTime(r.readAt) : 'Pendiente' }}</UiBadge></div>
                <details v-if="survey && r.done"><summary class="cursor-pointer">Ver respuestas</summary>
                  <p v-for="(q,i) in current.questions" :key="i" class="mt-2">{{ q.prompt }} · {{ current.responses.find(a => a.employeeId === r.employeeId)?.answers[i] }}</p>
                </details>
              </div>
            </template>
          </template>
          <form v-else-if="!current.done && !closed(current)" class="space-y-4" @submit.prevent="send">
            <UiField v-for="(q,i) in current.questions" :key="i">
              <UiFieldLabel>{{ q.prompt }}</UiFieldLabel>
              <UiTextarea v-if="q.type === 'text'" v-model="answers[i]" :aria-label="q.prompt" maxlength="2000" required />
              <UiRadioGroup v-else v-model="answers[i]" :aria-label="q.prompt" required>
                <label v-for="o in q.options" :key="o" class="flex items-center gap-2"><UiRadioGroupItem :value="o" />{{ o }}</label>
              </UiRadioGroup>
            </UiField>
            <UiFieldError v-if="message">{{ message }}</UiFieldError>
            <UiButton type="submit" :disabled="busy || answers.some(a => !a.trim())">{{ survey ? 'Enviar respuestas' : 'Confirmar lectura' }}</UiButton>
          </form>
          <p v-else>{{ current.done ? survey ? 'Respuestas enviadas' : 'Lectura confirmada' : 'Encuesta cerrada' }}</p>
        </div>
      </UiSheetContent>
    </UiSheet>
  </div>
</template>
