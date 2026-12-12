import test from 'node:test'
import assert from 'node:assert/strict'
import {
  FUERA_DEL_MENU, INICIO, MAS, NUEVO, SECCIONES, esPantallaCompleta, estaEnMas, tituloDe,
} from '../src/utils/navegacion.js'

const todas = [...SECCIONES, ...MAS, ...FUERA_DEL_MENU]

test('la barra tiene Mapa, Trabajos y Cuadrillas, en ese orden', () => {
  assert.deepEqual(SECCIONES.map((s) => s.titulo), ['Mapa', 'Trabajos', 'Cuadrillas'])
})

test('FARO arranca en el mapa, que es una de las secciones de la barra', () => {
  assert.equal(INICIO, 'mapa')
  assert.ok(SECCIONES.some((s) => s.clave === INICIO))
})

test('ninguna pantalla se pierde: están las doce y ninguna aparece dos veces', () => {
  const claves = todas.map((s) => s.clave)
  assert.equal(new Set(claves).size, claves.length)
  assert.deepEqual([...claves].sort(), [
    'asignacion', 'auditoria', 'ficha', 'gastoDiario', 'infraestructura', 'luminarias', 'mantenimiento', 'mapa', 'ordenes', 'reportes', 'tareas', 'usuarios',
  ])
})

test('Usuarios está en el menú "Más"', () => {
  assert.equal(estaEnMas('usuarios'), true)
  assert.equal(tituloDe('usuarios'), 'Usuarios')
})

test('"+ Nuevo" solo lleva a pantallas que existen en el menú', () => {
  for (const opcion of NUEVO) {
    assert.ok(todas.some((s) => s.clave === opcion.clave), `${opcion.clave} no está en el menú`)
  }
})

test('estaEnMas reconoce las pantallas del menú "Más"', () => {
  assert.equal(estaEnMas('infraestructura'), true)
  assert.equal(estaEnMas('tareas'), true)
  assert.equal(estaEnMas('ficha'), false)
  assert.equal(estaEnMas('mapa'), false)
  assert.equal(estaEnMas('no-existe'), false)
})

test('tituloDe usa el nombre de la barra y, si no conoce la clave, "FARO"', () => {
  assert.equal(tituloDe('ordenes'), 'Trabajos')
  assert.equal(tituloDe('ficha'), 'Ficha histórica')
  assert.equal(tituloDe('no-existe'), 'FARO')
})

test('solo el mapa ocupa la pantalla completa', () => {
  assert.equal(esPantallaCompleta('mapa'), true)
  assert.equal(esPantallaCompleta('ordenes'), false)
})

test('"Más" tiene Gasto del día, Infraestructura, Luminarias, Mis tareas, Usuarios, Mantenimiento periódico, Auditoría y Reportes; la Ficha histórica se abre desde la ficha del lugar', () => {
  assert.deepEqual(MAS.map((s) => s.titulo), ['Gasto del día', 'Infraestructura', 'Luminarias', 'Mis tareas', 'Usuarios', 'Mantenimiento periódico', 'Auditoría', 'Reportes'])
  assert.deepEqual(FUERA_DEL_MENU.map((s) => s.clave), ['ficha'])
})
