import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CAMPOS_POR_PASO, PASOS_ORDEN, TOTAL_PASOS, erroresDelPaso, numeroDePaso, pasoAnterior, pasoInicial,
  pasoSiguiente, porcentajeAvance, primerPasoConError,
} from '../src/utils/pasosOrden.js'

test('PASOS_ORDEN tiene el orden esperado y TOTAL_PASOS es 4 (revisar no cuenta)', () => {
  assert.deepEqual(PASOS_ORDEN, ['tipo', 'lugar', 'prioridad', 'detalle', 'revisar'])
  assert.equal(TOTAL_PASOS, 4)
  assert.equal(numeroDePaso('tipo'), 1)
  assert.equal(numeroDePaso('detalle'), 4)
  assert.equal(numeroDePaso('revisar'), null)
})

test('pasoSiguiente y pasoAnterior avanzan y retroceden sin salirse de la lista', () => {
  assert.equal(pasoSiguiente('lugar'), 'prioridad')
  assert.equal(pasoAnterior('lugar'), 'tipo')
  assert.equal(pasoSiguiente('revisar'), 'revisar')
  assert.equal(pasoAnterior('tipo'), 'tipo')
})

test('erroresDelPaso reparte cada error en su paso', () => {
  const errores = { tipo: 'a', altura: 'b', prioridad: 'c', descripcion: 'd', fechaInicio: 'e', lugarId: 'f' }
  assert.deepEqual(erroresDelPaso('tipo', errores), { tipo: 'a' })
  assert.deepEqual(erroresDelPaso('lugar', errores), { altura: 'b', lugarId: 'f' })
  assert.deepEqual(erroresDelPaso('prioridad', errores), { prioridad: 'c' })
  assert.deepEqual(erroresDelPaso('detalle', errores), { descripcion: 'd', fechaInicio: 'e' })
  assert.deepEqual(erroresDelPaso('revisar', errores), {})
})

test('un error de altura cae en lugar y uno de fechaInicio en detalle', () => {
  assert.deepEqual(Object.keys(erroresDelPaso('lugar', { altura: 'Indicá la altura.' })), ['altura'])
  assert.deepEqual(erroresDelPaso('detalle', { altura: 'x' }), {})
  assert.deepEqual(Object.keys(erroresDelPaso('detalle', { fechaInicio: 'x' })), ['fechaInicio'])
  assert.deepEqual(erroresDelPaso('lugar', { fechaInicio: 'x' }), {})
})

test('erroresDelPaso ignora los errores ya corregidos (undefined)', () => {
  assert.deepEqual(erroresDelPaso('tipo', { tipo: undefined }), {})
  assert.equal(primerPasoConError({ tipo: undefined }), null)
})

test('primerPasoConError devuelve el primero de la lista de pasos', () => {
  assert.equal(primerPasoConError({ prioridad: 'x' }), 'prioridad')
  assert.equal(primerPasoConError({ prioridad: 'x', tipo: 'y' }), 'tipo')
  assert.equal(primerPasoConError({}), null)
})

test('pasoInicial entra a revisar al editar y a tipo al crear', () => {
  assert.equal(pasoInicial({ editando: true }), 'revisar')
  assert.equal(pasoInicial({ editando: false }), 'tipo')
})

test('porcentajeAvance crece y revisar es 100', () => {
  const porcentajes = PASOS_ORDEN.map(porcentajeAvance)
  for (let i = 1; i < porcentajes.length; i++) assert.ok(porcentajes[i] > porcentajes[i - 1])
  assert.equal(porcentajeAvance('revisar'), 100)
  assert.ok(porcentajes[0] > 0)
})

test('un paso desconocido no hace explotar nada', () => {
  assert.deepEqual(erroresDelPaso('inventado', { tipo: 'x' }), {})
  assert.deepEqual(erroresDelPaso('constructor', { tipo: 'x' }), {})
  assert.deepEqual(erroresDelPaso(undefined, { tipo: 'x' }), {})
  assert.equal(pasoSiguiente('inventado'), 'tipo')
  assert.equal(pasoAnterior('inventado'), 'tipo')
  assert.equal(porcentajeAvance('inventado'), 0)
  assert.equal(numeroDePaso('inventado'), null)
})

test('todos los campos de CAMPOS_POR_PASO pertenecen a un solo paso', () => {
  const todos = Object.values(CAMPOS_POR_PASO).flat()
  assert.equal(new Set(todos).size, todos.length)
})
