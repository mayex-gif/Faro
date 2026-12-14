import test from 'node:test'
import assert from 'node:assert/strict'
import {
  accionPedida, accionesDeTarea, cerradasSinEnviar, numerosPorLugar, resumenMisTareas, tareaEnPosicion, tareasDeCuadrilla,
  textoAccion,
} from '../src/utils/tareas.js'

// Mismo flujo que carga el backend por defecto (ids y caminos). Solo datos en memoria.
const estados = [
  { id: 1, nombre: 'Pendiente', inicial: true, cierre: false, siguientes: [2, 3, 5] },
  { id: 2, nombre: 'Planificada', inicial: false, cierre: false, siguientes: [3, 1, 5] },
  { id: 3, nombre: 'En curso', inicial: false, cierre: false, siguientes: [4, 5] },
  { id: 4, nombre: 'Finalizada', inicial: false, cierre: true, siguientes: [] },
  { id: 5, nombre: 'Cancelada', inicial: false, cierre: true, siguientes: [] },
]
const ordenes = [
  { id: 1, cuadrillaId: 7, prioridad: 'MEDIA', estadoId: 2, fechaCreacion: '2026-10-01T08:00:00' },
  { id: 2, cuadrillaId: 7, prioridad: 'URGENTE', estadoId: 3, fechaCreacion: '2026-10-02T08:00:00' },
  { id: 3, cuadrillaId: 7, prioridad: 'ALTA', estadoId: 4, fechaCreacion: '2026-09-30T08:00:00' },
  { id: 4, cuadrillaId: 8, prioridad: 'ALTA', estadoId: 3, fechaCreacion: '2026-09-29T08:00:00' },
  { id: 5, cuadrillaId: null, prioridad: 'ALTA', estadoId: 1, fechaCreacion: '2026-09-28T08:00:00' },
]

test('las tareas son las de la cuadrilla que no están cerradas, las más urgentes primero', () => {
  assert.deepEqual(tareasDeCuadrilla(ordenes, estados, 7).map((o) => o.id), [2, 1])
})

test('acepta el id de la cuadrilla como texto (así viene del desplegable)', () => {
  assert.deepEqual(tareasDeCuadrilla(ordenes, estados, '8').map((o) => o.id), [4])
})

test('sin cuadrilla elegida no hay tareas', () => {
  assert.deepEqual(tareasDeCuadrilla(ordenes, estados, ''), [])
  assert.deepEqual(tareasDeCuadrilla(ordenes, estados, null), [])
})

test('si el backend no informa la cuadrilla de las órdenes, no hay tareas', () => {
  const sinCuadrilla = ordenes.map(({ cuadrillaId, ...resto }) => resto) // eslint-disable-line no-unused-vars
  assert.deepEqual(tareasDeCuadrilla(sinCuadrilla, estados, 7), [])
})

test('una tarea planificada se inicia; la otra opción es cancelarla', () => {
  const { principal, otras } = accionesDeTarea(ordenes[0], estados)
  assert.equal(principal.nombre, 'En curso')
  assert.deepEqual(otras.map((e) => e.nombre), ['Cancelada'])
})

test('una tarea en curso se finaliza; no se ofrece volver a pendiente', () => {
  const { principal, otras } = accionesDeTarea(ordenes[1], estados)
  assert.equal(principal.nombre, 'Finalizada')
  assert.deepEqual(otras.map((e) => e.nombre), ['Cancelada'])
  const desdePlanificada = accionesDeTarea(ordenes[0], estados)
  assert.ok(![desdePlanificada.principal, ...desdePlanificada.otras].some((e) => e.inicial))
})

test('una tarea cerrada o con estado desconocido no tiene acciones', () => {
  assert.deepEqual(accionesDeTarea(ordenes[2], estados), { principal: null, otras: [] })
  assert.deepEqual(accionesDeTarea({ id: 9, estadoId: 99 }, estados), { principal: null, otras: [] })
})

test('el texto del botón sale del tipo de destino, no del nombre', () => {
  assert.equal(textoAccion(estados[2], true), 'Iniciar tarea')
  assert.equal(textoAccion(estados[3], true), 'Finalizar tarea')
  assert.equal(textoAccion(estados[4], false), 'Pasar a Cancelada')
})

test('lo finalizado o cancelado sin señal sigue a la vista de su cuadrilla hasta que se envía', () => {
  const vistas = [
    { id: 2, cuadrillaId: 7, estadoId: 4, sinEnviar: true },   // finalizada sin señal: se muestra
    { id: 3, cuadrillaId: 7, estadoId: 4 },                    // finalizada que ya llegó: no
    { id: 6, cuadrillaId: 7, estadoId: 3, sinEnviar: true },   // iniciada sin señal: sigue entre las tareas, no acá
    { id: 4, cuadrillaId: 8, estadoId: 5, sinEnviar: true },   // de otra cuadrilla: no
  ]
  assert.deepEqual(cerradasSinEnviar(vistas, estados, '7').map((orden) => orden.id), [2])
  assert.deepEqual(cerradasSinEnviar(vistas, estados, ''), [])
})

// ---------- Pantalla del celular ----------

test('resumenMisTareas arma la línea completa', () => {
  assert.equal(resumenMisTareas({ cuadrilla: 'Cuadrilla Verde', cantidad: 3, hora: '10:42' }), 'Cuadrilla Verde · 3 tareas · al día 10:42')
})

test('resumenMisTareas no repite "Cuadrilla" (sin importar mayúsculas) y lo agrega si falta', () => {
  assert.equal(resumenMisTareas({ cuadrilla: 'cuadrilla verde', cantidad: 2 }), 'cuadrilla verde · 2 tareas')
  assert.equal(resumenMisTareas({ cuadrilla: 'Verde', cantidad: 2 }), 'Cuadrilla Verde · 2 tareas')
})

test('resumenMisTareas: singular y sin tareas', () => {
  assert.equal(resumenMisTareas({ cuadrilla: 'Cuadrilla Verde', cantidad: 1, hora: '08:00' }), 'Cuadrilla Verde · 1 tarea · al día 08:00')
  assert.equal(resumenMisTareas({ cuadrilla: 'Cuadrilla Verde', cantidad: 0, hora: '08:00' }), 'Cuadrilla Verde · sin tareas · al día 08:00')
})

test('resumenMisTareas sin hora no agrega "al día"', () => {
  assert.equal(resumenMisTareas({ cuadrilla: 'Cuadrilla Vial', cantidad: 4 }), 'Cuadrilla Vial · 4 tareas')
  assert.equal(resumenMisTareas({ cuadrilla: 'Cuadrilla Vial', cantidad: 4, hora: '' }), 'Cuadrilla Vial · 4 tareas')
})

test('resumenMisTareas sin cuadrilla dice solo "Sin cuadrilla asignada"', () => {
  assert.equal(resumenMisTareas({ cuadrilla: null, cantidad: 3, hora: '10:42' }), 'Sin cuadrilla asignada')
  assert.equal(resumenMisTareas({ cuadrilla: '  ', cantidad: 0 }), 'Sin cuadrilla asignada')
  assert.equal(resumenMisTareas(), 'Sin cuadrilla asignada')
})

test('tareaEnPosicion devuelve la tarea, su número y el total', () => {
  const lista = ['a', 'b', 'c']
  assert.deepEqual(tareaEnPosicion(lista, 0), { tarea: 'a', numero: 1, total: 3 })
  assert.deepEqual(tareaEnPosicion(lista, 2), { tarea: 'c', numero: 3, total: 3 })
})

test('tareaEnPosicion da la vuelta con ‹ y ›, incluso con índices grandes', () => {
  const lista = ['a', 'b', 'c']
  assert.equal(tareaEnPosicion(lista, -1).tarea, 'c')
  assert.equal(tareaEnPosicion(lista, 3).tarea, 'a')
  assert.equal(tareaEnPosicion(lista, 7).numero, 2)
  assert.equal(tareaEnPosicion(lista, -5).tarea, 'b')
})

test('tareaEnPosicion con lista vacía o null', () => {
  const vacio = { tarea: null, numero: 0, total: 0 }
  assert.deepEqual(tareaEnPosicion([], 0), vacio)
  assert.deepEqual(tareaEnPosicion(null, 3), vacio)
})

test('accionPedida devuelve el estado solo si es la acción principal', () => {
  const enCurso = { id: 10, estadoId: 3 }
  assert.equal(accionPedida(enCurso, estados, 4), estados[3])
  assert.equal(accionPedida(enCurso, estados, '4'), estados[3])
  const planificada = { id: 11, estadoId: 2 }
  assert.equal(accionPedida(planificada, estados, 3), estados[2])
})

test('accionPedida rechaza lo que no es la acción principal', () => {
  const enCurso = { id: 10, estadoId: 3 }
  assert.equal(accionPedida(enCurso, estados, 5), null)
  assert.equal(accionPedida(enCurso, estados, 1), null)
  assert.equal(accionPedida({ id: 12, estadoId: 4 }, estados, 4), null)
})

test('accionPedida con orden o estado pedido vacíos devuelve null', () => {
  assert.equal(accionPedida(null, estados, 4), null)
  assert.equal(accionPedida({ id: 10, estadoId: 3 }, estados, null), null)
  assert.equal(accionPedida({ id: 10, estadoId: 3 }, estados, undefined), null)
  assert.equal(accionPedida({ id: 10, estadoId: 3 }, estados, ''), null)
})

test('numerosPorLugar numera según la posición, con la clave como texto', () => {
  const numeros = numerosPorLugar([{ lugarId: 7 }, { lugarId: '9' }, { lugarId: 4 }])
  assert.deepEqual([...numeros], [['7', 1], ['9', 2], ['4', 3]])
  assert.equal(numeros.get(String(9)), 2)
})

test('numerosPorLugar: si el lugar se repite queda el número de la primera tarea', () => {
  const numeros = numerosPorLugar([{ lugarId: 7 }, { lugarId: 4 }, { lugarId: '7' }])
  assert.deepEqual([...numeros], [['7', 1], ['4', 2]])
})

test('numerosPorLugar saltea las tareas sin lugar pero las cuenta', () => {
  const numeros = numerosPorLugar([{ lugarId: null }, { lugarId: 5 }, { lugarId: '' }, { lugarId: 6 }, {}])
  assert.deepEqual([...numeros], [['5', 2], ['6', 4]])
})

test('numerosPorLugar con lista vacía o null devuelve un Map vacío', () => {
  assert.equal(numerosPorLugar([]).size, 0)
  assert.equal(numerosPorLugar(null).size, 0)
})
