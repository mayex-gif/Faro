import test from 'node:test'
import assert from 'node:assert/strict'
import { sincronizacionDemorada } from '../src/utils/ordenesTrabajo.js'

// Solo datos en memoria: no se modifica la base.
function orden(cambios = {}) {
  return Object.freeze({ id: 1, fechaCreacion: '2026-10-26T08:00:00', recibidaEn: '2026-10-26T18:00:00', ...cambios })
}

test('cargada sin señal y recibida horas después devuelve cuándo llegó', () => {
  assert.deepEqual(sincronizacionDemorada(orden()), { recibidaEn: '2026-10-26T18:00:00' })
})

test('una diferencia de segundos (cargada con señal) no avisa nada', () => {
  assert.equal(sincronizacionDemorada(orden({ recibidaEn: '2026-10-26T08:00:03' })), null)
})

test('el umbral son 2 minutos: 1:59 no avisa y 2:00 sí', () => {
  assert.equal(sincronizacionDemorada(orden({ recibidaEn: '2026-10-26T08:01:59' })), null)
  assert.notEqual(sincronizacionDemorada(orden({ recibidaEn: '2026-10-26T08:02:00' })), null)
})

test('una orden vieja sin recibidaEn (ausente o null) no avisa nada', () => {
  assert.equal(sincronizacionDemorada(orden({ recibidaEn: null })), null)
  assert.equal(sincronizacionDemorada(orden({ recibidaEn: undefined })), null)
})

test('sin fechaCreacion no avisa nada', () => {
  assert.equal(sincronizacionDemorada(orden({ fechaCreacion: undefined })), null)
})

test('una orden null o undefined no explota', () => {
  assert.equal(sincronizacionDemorada(null), null)
  assert.equal(sincronizacionDemorada(undefined), null)
})

test('una fecha que no se puede leer no avisa nada', () => {
  assert.equal(sincronizacionDemorada(orden({ recibidaEn: 'basura' })), null)
  assert.equal(sincronizacionDemorada(orden({ fechaCreacion: 'basura' })), null)
})
