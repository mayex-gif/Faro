import test from 'node:test'
import assert from 'node:assert/strict'
import {
  inicioDe, puedeAsignar, puedeCambiarEstadoLuminaria, puedeCargarLuminariaAFuturo, puedeCrearOrden, puedeGestionarMantenimiento, puedeGestionarUsuarios, puedeVer,
  puedeCargarGastoExtra, puedeCerrarDia, puedeVerAuditoria, puedeVerCajaCompleta, puedeVerReportes, rolConocido, tieneRol,
} from '../src/utils/permisos.js'

const encargado = { activo: true, rol: 'ENCARGADO_CORRALON' }
const mesa = { activo: true, rol: 'MESA_ENTRADAS' }
const capataz = { activo: true, rol: 'CAPATAZ_CUADRILLA', cuadrillaId: 2 }
const vistas = ['mapa', 'ordenes', 'asignacion', 'infraestructura', 'ficha', 'tareas', 'usuarios']

test('el encargado ve todas las pantallas y puede crear órdenes y asignar cuadrillas', () => {
  assert.equal(vistas.every((vista) => puedeVer(encargado, vista)), true)
  assert.equal(puedeCrearOrden(encargado), true)
  assert.equal(puedeAsignar(encargado), true)
  assert.equal(inicioDe(encargado), 'mapa')
})

test('mesa puede cargar órdenes y consultar el mapa y la historia, sin administrar cuadrillas', () => {
  assert.deepEqual(vistas.filter((vista) => puedeVer(mesa, vista)), ['mapa', 'ordenes', 'ficha', 'usuarios'])
  assert.equal(puedeCrearOrden(mesa), true)
  assert.equal(puedeAsignar(mesa), false)
})

test('el capataz empieza en Mis tareas y no tiene acceso a carga o asignación de órdenes', () => {
  assert.equal(inicioDe(capataz), 'tareas')
  assert.deepEqual(vistas.filter((vista) => puedeVer(capataz, vista)), ['mapa', 'ficha', 'tareas'])
  assert.equal(puedeCrearOrden(capataz), false)
  assert.equal(puedeAsignar(capataz), false)
})

test('no se conceden vistas a cuentas inactivas, desconocidas ni ausentes', () => {
  for (const usuario of [null, {}, { ...encargado, activo: false }, { activo: true, rol: 'OTRO' }, { activo: true, rol: 'toString' }]) {
    assert.equal(vistas.some((vista) => puedeVer(usuario, vista)), false)
    assert.equal(puedeCrearOrden(usuario), false)
    assert.equal(puedeAsignar(usuario), false)
    assert.equal(puedeGestionarUsuarios(usuario), false)
  }
  assert.equal(tieneRol(mesa, 'ENCARGADO_CORRALON', 'MESA_ENTRADAS'), true)
  assert.equal(rolConocido('CAPATAZ_CUADRILLA'), true)
  assert.equal(rolConocido('toString'), false)
})

test('gestionan usuarios el encargado y mesa de entradas; el capataz no', () => {
  assert.equal(puedeGestionarUsuarios(encargado), true)
  assert.equal(puedeGestionarUsuarios(mesa), true)
  assert.equal(puedeGestionarUsuarios(capataz), false)
  assert.equal(puedeVer(capataz, 'usuarios'), false)
})

test('mantenimiento periódico y auditoría son solo del encargado del corralón', () => {
  assert.equal(puedeGestionarMantenimiento(encargado), true)
  assert.equal(puedeGestionarMantenimiento(mesa), false)
  assert.equal(puedeGestionarMantenimiento(capataz), false)
  assert.equal(puedeVerAuditoria(encargado), true)
  assert.equal(puedeVerAuditoria(mesa), false)
  assert.equal(puedeVerAuditoria(capataz), false)
  assert.equal(puedeVer(encargado, 'mantenimiento'), true)
  assert.equal(puedeVer(encargado, 'auditoria'), true)
  assert.equal(puedeVer(mesa, 'mantenimiento'), false)
  assert.equal(puedeVer(mesa, 'auditoria'), false)
})

test('reportes e indicadores son solo del encargado del corralón', () => {
  assert.equal(puedeVerReportes(encargado), true)
  assert.equal(puedeVerReportes(mesa), false)
  assert.equal(puedeVerReportes(capataz), false)
  assert.equal(puedeVer(encargado, 'reportes'), true)
  assert.equal(puedeVer(mesa, 'reportes'), false)
  assert.equal(puedeVer(capataz, 'reportes'), false)
})

test('solo el encargado cambia el estado de una luminaria desde el mapa (como en el backend)', () => {
  assert.equal(puedeCambiarEstadoLuminaria(encargado), true)
  assert.equal(puedeCambiarEstadoLuminaria(mesa), false)
  assert.equal(puedeCambiarEstadoLuminaria(capataz), false)
  assert.equal(puedeCambiarEstadoLuminaria(null), false)
})

test('la sección Luminarias (Más → Luminarias) es del encargado, como Infraestructura', () => {
  assert.equal(puedeVer(encargado, 'luminarias'), true)
  assert.equal(puedeVer(mesa, 'luminarias'), false)
  assert.equal(puedeVer(capataz, 'luminarias'), false)
})

test('las luminarias a futuro las carga solo el encargado (por ahora, hasta que exista el rol Intendente)', () => {
  assert.equal(puedeCargarLuminariaAFuturo(encargado), true)
  assert.equal(puedeCargarLuminariaAFuturo(mesa), false)
  assert.equal(puedeCargarLuminariaAFuturo(capataz), false)
})

test('el gasto del día: lo ven encargado y capataz (no mesa); solo el encargado cierra y ve la caja completa', () => {
  assert.equal(puedeVer(encargado, 'gastoDiario'), true)
  assert.equal(puedeVer(capataz, 'gastoDiario'), true)
  assert.equal(puedeVer(mesa, 'gastoDiario'), false)
  assert.equal(puedeCerrarDia(encargado), true)
  assert.equal(puedeCerrarDia(capataz), false)
  assert.equal(puedeCerrarDia(mesa), false)
  assert.equal(puedeVerCajaCompleta(encargado), true)
  assert.equal(puedeVerCajaCompleta(capataz), false)
  assert.equal(puedeCargarGastoExtra(encargado), true)
  assert.equal(puedeCargarGastoExtra(capataz), true)
  assert.equal(puedeCargarGastoExtra(mesa), false)
  assert.equal(puedeCargarGastoExtra({ ...encargado, activo: false }), false)
  assert.equal(puedeCargarGastoExtra(null), false)
})
