import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const domains = fileURLToPath(new URL('../server/domains/', import.meta.url))
const layers = ['services', 'policies', 'repositories', 'validations', 'types']

function directories(path: string) {
  return readdirSync(path, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name)
}

test('los módulos de cada dominio mantienen la estructura de arquitectura-api.md', () => {
  const hr = directories(join(domains, 'rrhh'))
  for (const name of ['seleccion', 'personal', 'planillas', 'capacitaciones', 'desempeno', 'bienestar', 'comunicaciones']) {
    assert.ok(hr.includes(name), `Falta rrhh/${name}`)
  }
  for (const domain of directories(domains)) {
    for (const module of directories(join(domains, domain))) {
      for (const layer of layers) {
        const path = join(domains, domain, module, layer)
        assert.ok(readdirSync(path).some(file => file.endsWith('.ts')), `Sin implementación en ${path}`)
      }
    }
  }
})
