import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { effectScope, reactive } from 'vue'
import type { CompanyInput, CompanyRucData } from '../shared/types/company'
import { RucService } from '../server/integrations/ruc/ruc-search'
import { useCompanyRucLookup } from '../app/composables/useCompanyRucLookup'

const xml = (content: string) => `<S:Envelope xmlns:S="http://schemas.xmlsoap.org/soap/envelope/"><S:Body><buscarRucResponse><return>${content}</return></buscarRucResponse></S:Body></S:Envelope>`
const result = (ruc = '20131312955'): CompanyRucData => ({ ruc, legalName: 'Empresa de prueba', tradeName: null, address: null, department: 'Lima', province: 'Lima', district: 'Lima' })
const input = (): CompanyInput => ({ ruc: '', legalName: '', tradeName: '', address: '', department: '', province: '', district: '', phone: '', email: '', active: true })

async function until(check: () => boolean) {
  for (let attempt = 0; attempt < 80; attempt++) {
    if (check()) return
    await delay(10)
  }
  assert.ok(check(), 'La consulta no alcanzó el estado esperado.')
}

test('el servicio resuelve la razón social y la ubicación a partir del ubigeo', async () => {
  let sent: RequestInit | undefined
  const service = new RucService(async (_url, init) => {
    sent = init
    return new Response(xml('<numRuc>20131312955</numRuc><nombre> EMPRESA &amp; ASOCIADOS </nombre><ubigeoRuc>150101</ubigeoRuc><claveSol>no-exponer</claveSol>'))
  })
  const company = await service.get('20131312955')
  assert.equal(company.razonSocial, 'EMPRESA & ASOCIADOS')
  assert.equal(company.departamento, 'Lima')
  assert.equal(company.provincia, 'Lima')
  assert.equal(company.distrito, 'Lima')
  assert.equal(company.direccion, '')
  assert.ok(sent?.signal)
  assert.ok(String(sent?.body).includes('<arg0>20131312955</arg0>'))
  assert.equal('claveSol' in company, false)
})

test('rechaza formatos inválidos sin consultar y distingue respuestas vacías de fallos del proveedor', async (context) => {
  context.mock.method(console, 'error', () => {})
  let calls = 0
  const invalid = new RucService(async () => { calls++; return new Response('') })
  await assert.rejects(invalid.get('<xml>'), /11 dígitos/)
  assert.equal(calls, 0)
  await assert.rejects(new RucService(async () => new Response(xml(''))).get('20131312955'), { statusCode: 404 })
  for (const response of [new Response('fallo', { status: 503 }), new Response('<html>Bloqueo</html>'), new Response('<Fault><faultcode>Server</faultcode></Fault>')]) {
    await assert.rejects(new RucService(async () => response).get('20131312955'), error => error instanceof Error && !('statusCode' in error))
  }
})

test('consulta automáticamente al completar once dígitos y conserva los campos sin datos del proveedor', async () => {
  const form = reactive(input())
  form.address = 'Dirección ingresada manualmente'
  const calls: string[] = []
  const scope = effectScope()
  const lookup = scope.run(() => useCompanyRucLookup(form, async (ruc) => { calls.push(ruc); return result(ruc) }))!
  try {
    form.ruc = '2013131295'
    await delay(400)
    assert.equal(calls.length, 0)
    form.ruc = '20131312955'
    assert.equal(lookup.loading.value, true)
    await until(() => lookup.state.value === 'success')
    assert.deepEqual(calls, ['20131312955'])
    assert.equal(form.legalName, 'Empresa de prueba')
    assert.equal(form.department, 'Lima')
    assert.equal(form.address, 'Dirección ingresada manualmente')
  }
  finally { scope.stop() }
})

test('ignora respuestas anteriores y conserva las ediciones hechas mientras se consulta', async () => {
  const form = reactive(input())
  const pending: { ruc: string, signal: AbortSignal, resolve: (value: CompanyRucData) => void }[] = []
  const scope = effectScope()
  const lookup = scope.run(() => useCompanyRucLookup(form, (ruc, signal) => new Promise(resolve => pending.push({ ruc, signal, resolve }))))!
  try {
    form.ruc = '20131312955'
    await until(() => pending.length === 1)
    form.ruc = '20100070970'
    assert.equal(pending[0]!.signal.aborted, true)
    await until(() => pending.length === 2)
    pending[0]!.resolve(result())
    await delay(10)
    assert.equal(form.legalName, '')
    assert.equal(lookup.state.value, 'loading')
    form.legalName = 'Edición propia'
    pending[1]!.resolve(result('20100070970'))
    await until(() => lookup.state.value === 'success')
    assert.equal(form.legalName, 'Edición propia')
    assert.equal(form.district, 'Lima')
  }
  finally { scope.stop() }
})

test('limpia los valores de una consulta anterior al cambiar el RUC y permite reintentar', async () => {
  const form = reactive(input())
  let fail = false
  const scope = effectScope()
  const lookup = scope.run(() => useCompanyRucLookup(form, async (ruc) => {
    if (fail) throw { data: { message: 'Consulta no disponible.' } }
    return result(ruc)
  }))!
  try {
    form.ruc = '20131312955'
    await until(() => lookup.state.value === 'success')
    form.address = 'Dirección propia'
    form.ruc = '20100070970'
    assert.equal(form.legalName, '')
    assert.equal(form.address, 'Dirección propia')
    fail = true
    await until(() => lookup.state.value === 'error')
    assert.equal(lookup.message.value, 'Consulta no disponible.')
    fail = false
    lookup.retry()
    await until(() => lookup.state.value === 'success')
    assert.equal(form.ruc, '20100070970')
  }
  finally { scope.stop() }
})

test('al editar una empresa no consulta el RUC existente y al salir cancela solicitudes pendientes', async () => {
  const form = reactive({ ...input(), ruc: '20131312955', legalName: 'Empresa guardada' })
  let calls = 0
  let signal: AbortSignal | undefined
  let resolve: ((value: CompanyRucData) => void) | undefined
  const scope = effectScope()
  scope.run(() => useCompanyRucLookup(form, (_ruc, abort) => {
    calls++
    signal = abort
    return new Promise(done => { resolve = done })
  }))
  await delay(400)
  assert.equal(calls, 0)
  assert.equal(form.legalName, 'Empresa guardada')
  form.ruc = '20100070970'
  await until(() => calls === 1)
  scope.stop()
  assert.equal(signal?.aborted, true)
  resolve?.(result('20100070970'))
  await delay(10)
  assert.equal(form.legalName, 'Empresa guardada')
})
