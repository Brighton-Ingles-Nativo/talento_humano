import assert from 'node:assert/strict'
import test from 'node:test'
import { parseOpening, previousStage, transitions } from '../shared/utils/openings.ts'

const input = { title: ' Operario ', area: 'Producción', vacancies: 20, requirements: 'Experiencia' }

test('la solicitud solo acepta campos de convocatoria y limpia el puesto', () => {
  assert.deepEqual(parseOpening({ ...input, status: 'PUBLICADA', creatorId: 'otro' }), { ...input, title: 'Operario' })
})

test('rechaza campos vacíos, requisitos excesivos y cantidades inválidas', () => {
  for (const vacancies of [0, -1, 1.5, '5', 2147483648]) assert.equal(parseOpening({ ...input, vacancies }), null)
  for (const key of ['title', 'area', 'requirements']) assert.equal(parseOpening({ ...input, [key]: ' ' }), null)
  assert.equal(parseOpening({ ...input, requirements: 'x'.repeat(5001) }), null)
})

test('la reapertura recupera la etapa previa según las fechas registradas', () => {
  const date = new Date()
  assert.equal(previousStage({ approvedAt: null, publishedAt: null }), 'PENDIENTE')
  assert.equal(previousStage({ approvedAt: date, publishedAt: null }), 'APROBADA')
  assert.equal(previousStage({ approvedAt: date, publishedAt: date }), 'PUBLICADA')
})

test('solo se publica tras aprobar y la reapertura es independiente del flujo normal', () => {
  assert.deepEqual(transitions.PENDIENTE, ['APROBADA', 'CERRADA'])
  assert.deepEqual(transitions.APROBADA, ['PUBLICADA', 'CERRADA'])
  assert.deepEqual(transitions.PUBLICADA, ['CERRADA'])
  assert.deepEqual(transitions.CERRADA, [])
})
