import type { CompanyInput, CompanyRucData } from '#shared/types/company'
import { computed, onScopeDispose, ref, watch } from 'vue'

type Lookup = (ruc: string, signal: AbortSignal) => Promise<CompanyRucData>
const fields = ['legalName', 'tradeName', 'address', 'department', 'province', 'district'] as const
type Field = typeof fields[number]

export function useCompanyRucLookup(form: CompanyInput, request: Lookup) {
  const state = ref<'idle' | 'loading' | 'success' | 'error'>('idle')
  const message = ref('')
  const loading = computed(() => state.value === 'loading')
  let controller: AbortController | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let revision = 0
  const applied = new Map<Field, string>()

  function cancel() {
    revision++
    controller?.abort()
    clearTimeout(timer)
  }

  function lookup(debounce = false) {
    cancel()
    message.value = ''
    state.value = 'idle'
    const ruc = form.ruc.trim()
    if (!/^\d{11}$/.test(ruc)) return
    const current = revision
    const baseline = Object.fromEntries(fields.map(field => [field, form[field]]))
    const abort = new AbortController()
    controller = abort
    state.value = 'loading'
    const run = async () => {
      try {
        const result = await request(ruc, abort.signal)
        if (current !== revision || form.ruc.trim() !== ruc || abort.signal.aborted) return
        if (result.ruc !== ruc) throw new Error('RUC distinto al solicitado.')
        for (const field of fields) {
          const value = result[field]?.trim()
          // Conserva las ediciones realizadas mientras la consulta está pendiente.
          if (value && form[field] === baseline[field]) {
            form[field] = value
            applied.set(field, value)
          }
        }
        state.value = 'success'
        message.value = 'Se completaron los datos disponibles. Revisa y completa los campos restantes.'
      }
      catch (error: unknown) {
        if (current !== revision || abort.signal.aborted) return
        state.value = 'error'
        const response = error as { data?: { message?: string } }
        message.value = response.data?.message ?? 'No se pudo consultar el RUC. Reintenta o completa los datos manualmente.'
      }
    }
    if (debounce) timer = setTimeout(() => { void run() }, 350)
    else void run()
  }

  watch(() => form.ruc, () => {
    for (const [field, value] of applied) {
      if (form[field] === value) form[field] = ''
    }
    applied.clear()
    lookup(true)
  }, { flush: 'sync' })
  onScopeDispose(cancel)
  return { state, message, loading, retry: () => lookup() }
}
