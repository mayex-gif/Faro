import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { beforeEach, test } from 'node:test'
import { CLAVE_TEMA, cambiarTema, escucharTema, esOscuro } from '../src/utils/tema.js'

let guardado
beforeEach(() => {
  guardado = {}
  globalThis.window = new EventTarget()
  globalThis.document = { documentElement: { dataset: {} } }
  globalThis.localStorage = { setItem: (clave, valor) => { guardado[clave] = valor } }
})

test('cambiarTema prende y apaga el modo oscuro, lo recuerda y avisa', () => {
  let avisos = 0
  const dejar = escucharTema(() => { avisos += 1 })
  cambiarTema()
  assert.equal(esOscuro(), true)
  assert.equal(guardado[CLAVE_TEMA], 'oscuro')
  cambiarTema()
  assert.equal(esOscuro(), false)
  assert.equal(guardado[CLAVE_TEMA], 'claro')
  assert.equal(avisos, 2)
  dejar()
  cambiarTema()
  assert.equal(avisos, 2)
})

test('si el navegador no deja guardar, el cambio igual funciona', () => {
  globalThis.localStorage = { setItem() { throw new Error('bloqueado') } }
  cambiarTema()
  assert.equal(esOscuro(), true)
})

test('si se cambia en otra pestaña, esta también cambia', () => {
  escucharTema(() => {})
  window.dispatchEvent(Object.assign(new Event('storage'), { key: CLAVE_TEMA, newValue: 'oscuro' }))
  assert.equal(esOscuro(), true)
})

// El script que evita el destello blanco está escrito a mano en los dos HTML: tiene que usar la misma clave
test('index.html y sin-conexion.html aplican el modo con la misma clave', () => {
  for (const archivo of ['index.html', 'sin-conexion.html']) {
    const html = readFileSync(new URL(`../${archivo}`, import.meta.url), 'utf8')
    assert.ok(html.includes(`localStorage.getItem('${CLAVE_TEMA}') === 'oscuro'`), archivo)
  }
})
