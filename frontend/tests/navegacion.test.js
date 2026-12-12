import test from 'node:test'
import assert from 'node:assert/strict'
import {
  AGREGAR_EN_MAPA, FUERA_DEL_MENU, INICIO, MAS, NUEVO, SECCIONES, destinoDeNuevo, esPantallaCompleta, estaEnMas,
  opcionesNuevo, tituloDe,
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

// ---------- "+ Nuevo" en el celular ----------

const claves = (lista) => lista.map((o) => o.clave)
const congelada = Object.freeze(NUEVO.map((o) => Object.freeze({ ...o })))

test('AGREGAR_EN_MAPA no es una pantalla ni está en NUEVO', () => {
  assert.equal(AGREGAR_EN_MAPA.clave, 'agregar-lugar')
  assert.ok(!NUEVO.some((o) => o.clave === AGREGAR_EN_MAPA.clave))
  assert.ok(!todas.some((s) => s.clave === AGREGAR_EN_MAPA.clave))
})

test('opcionesNuevo en la compu devuelve la lista tal cual, con o sin permiso', () => {
  assert.equal(opcionesNuevo(congelada), congelada)
  assert.equal(opcionesNuevo(congelada, { esCelular: false, puedeAgregar: true }), congelada)
})

test('opcionesNuevo en el celular sin permiso devuelve la lista tal cual', () => {
  assert.equal(opcionesNuevo(congelada, { esCelular: true, puedeAgregar: false }), congelada)
})

test('opcionesNuevo en el celular con permiso agrega "Marcar un lugar" después de la orden', () => {
  const lista = opcionesNuevo(congelada, { esCelular: true, puedeAgregar: true })
  assert.deepEqual(claves(lista), ['ordenes', 'agregar-lugar', 'infraestructura', 'luminarias'])
  assert.notEqual(lista, congelada)
})

test('opcionesNuevo sin "ordenes" pone la opción al principio', () => {
  const sinOrdenes = Object.freeze(NUEVO.filter((o) => o.clave !== 'ordenes'))
  const lista = opcionesNuevo(sinOrdenes, { esCelular: true, puedeAgregar: true })
  assert.deepEqual(claves(lista), ['agregar-lugar', 'infraestructura', 'luminarias'])
})

test('opcionesNuevo con la lista de mesa de entradas (solo órdenes) y con lista vacía', () => {
  const soloOrdenes = Object.freeze([NUEVO[0]])
  assert.deepEqual(claves(opcionesNuevo(soloOrdenes, { esCelular: true, puedeAgregar: true })), ['ordenes', 'agregar-lugar'])
  assert.deepEqual(claves(opcionesNuevo([], { esCelular: true, puedeAgregar: true })), ['agregar-lugar'])
  assert.deepEqual(opcionesNuevo([], { esCelular: true }), [])
})

test('opcionesNuevo no modifica la lista que recibe', () => {
  assert.doesNotThrow(() => opcionesNuevo(congelada, { esCelular: true, puedeAgregar: true }))
  assert.deepEqual(claves(congelada), ['ordenes', 'infraestructura', 'luminarias'])
})

test('destinoDeNuevo: marcar un lugar va al mapa listo para marcar', () => {
  assert.deepEqual(destinoDeNuevo('agregar-lugar', 7), ['mapa', { agregar: true, vez: 7 }])
})

test('destinoDeNuevo: la orden abre el formulario nuevo; el resto va a su pantalla', () => {
  assert.deepEqual(destinoDeNuevo('ordenes', 3), ['ordenes', { nueva: 3 }])
  assert.deepEqual(destinoDeNuevo('luminarias', 3), ['luminarias', {}])
  assert.deepEqual(destinoDeNuevo('infraestructura', 3), ['infraestructura', {}])
})
