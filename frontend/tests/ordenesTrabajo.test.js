import test from 'node:test'
import assert from 'node:assert/strict'
import { ORIGENES, PRIORIDADES, TIPOS_TRABAJO, etiqueta, resumenDeLaOrden, sincronizacionDemorada } from '../src/utils/ordenesTrabajo.js'
import { accionesDeOrden } from '../src/utils/accionesOrden.js'

const valores = (lista) => lista.map((opcion) => opcion.valor)

// IMPORTANTE: este test avisa si alguien rompe el contrato con el backend.
// Estos `valor` son los enums del backend: si cambian, el backend rechaza las órdenes.
test('los valores del backend de tipos, orígenes y prioridades no cambiaron', () => {
  assert.deepEqual(valores(TIPOS_TRABAJO), ['PODA', 'CORTE_DE_PASTO', 'PINTURA', 'BACHEO', 'LIMPIEZA', 'ALUMBRADO', 'OTRO'])
  assert.deepEqual(valores(ORIGENES), ['RECLAMO_VECINAL', 'PLAN_MANTENIMIENTO', 'ORDEN_DIRECTA'])
  assert.deepEqual(valores(PRIORIDADES), ['BAJA', 'MEDIA', 'ALTA', 'URGENTE'])
  assert.equal(TIPOS_TRABAJO.length, 7)
  assert.equal(ORIGENES.length, 3)
  assert.equal(PRIORIDADES.length, 4)
})

test('las etiquetas de los tipos de trabajo siguen siendo las de siempre', () => {
  assert.deepEqual(
    TIPOS_TRABAJO.map((tipo) => tipo.etiqueta),
    ['Poda', 'Corte de pasto', 'Pintura', 'Bacheo', 'Limpieza', 'Alumbrado', 'Otro'],
  )
})

test('cada tipo de trabajo tiene ícono y ejemplo, ninguno vacío', () => {
  for (const tipo of TIPOS_TRABAJO) {
    assert.equal(typeof tipo.icono, 'string')
    assert.notEqual(tipo.icono.trim(), '')
    assert.equal(typeof tipo.ejemplo, 'string')
    assert.notEqual(tipo.ejemplo.trim(), '')
  }
})

test('cada prioridad tiene ayuda y un color hexadecimal válido', () => {
  for (const prioridad of PRIORIDADES) {
    assert.equal(typeof prioridad.ayuda, 'string')
    assert.notEqual(prioridad.ayuda.trim(), '')
    assert.match(prioridad.color, /^#[0-9A-Fa-f]{6}$/)
  }
})

test('etiqueta() devuelve el texto de un valor, o el valor crudo si no lo conoce', () => {
  assert.equal(etiqueta(TIPOS_TRABAJO, 'PODA'), 'Poda')
  assert.equal(etiqueta(ORIGENES, 'RECLAMO_VECINAL'), 'Reclamo vecinal')
  assert.equal(etiqueta(TIPOS_TRABAJO, 'INEXISTENTE'), 'INEXISTENTE')
})

test('los orígenes quedaron intactos: solo valor y etiqueta, sin datos de presentación', () => {
  for (const origen of ORIGENES) {
    assert.deepEqual(Object.keys(origen).sort(), ['etiqueta', 'valor'])
  }
})

const LUGARES_RESUMEN = [{ id: 3, nombre: 'Plaza principal' }, { id: 4, nombre: 'Calle Mitre' }]

test('resumenDeLaOrden() pide el tipo si falta', () => {
  assert.equal(resumenDeLaOrden({ tipo: '', lugarId: '3', prioridad: 'ALTA' }, LUGARES_RESUMEN), 'Elegí el tipo de trabajo')
})

test('resumenDeLaOrden() pide el lugar si falta', () => {
  assert.equal(resumenDeLaOrden({ tipo: 'PODA', lugarId: '', prioridad: 'ALTA' }, LUGARES_RESUMEN), 'Elegí el lugar')
})

test('resumenDeLaOrden() pide la prioridad si falta', () => {
  assert.equal(resumenDeLaOrden({ tipo: 'PODA', lugarId: '3', prioridad: '' }, LUGARES_RESUMEN), 'Elegí la prioridad')
})

test('resumenDeLaOrden() avisa primero lo que falta en el orden tipo, lugar, prioridad', () => {
  assert.equal(resumenDeLaOrden({ tipo: '', lugarId: '', prioridad: '' }, LUGARES_RESUMEN), 'Elegí el tipo de trabajo')
  assert.equal(resumenDeLaOrden({ tipo: 'PODA', lugarId: '', prioridad: '' }, LUGARES_RESUMEN), 'Elegí el lugar')
})

test('resumenDeLaOrden() arma el resumen cuando está todo completo', () => {
  assert.equal(resumenDeLaOrden({ tipo: 'PODA', lugarId: '3', prioridad: 'ALTA' }, LUGARES_RESUMEN), 'Poda en Plaza principal · prioridad alta')
})

test('resumenDeLaOrden() compara el lugarId como texto contra un id numérico', () => {
  assert.equal(resumenDeLaOrden({ tipo: 'BACHEO', lugarId: '4', prioridad: 'URGENTE' }, LUGARES_RESUMEN), 'Bacheo en Calle Mitre · prioridad urgente')
  assert.equal(resumenDeLaOrden({ tipo: 'BACHEO', lugarId: 4, prioridad: 'BAJA' }, LUGARES_RESUMEN), 'Bacheo en Calle Mitre · prioridad baja')
})

test('resumenDeLaOrden() trata un lugarId que no está en la lista como lugar faltante', () => {
  assert.equal(resumenDeLaOrden({ tipo: 'PODA', lugarId: '99', prioridad: 'ALTA' }, LUGARES_RESUMEN), 'Elegí el lugar')
})

// ===================== Aviso de orden cargada sin señal =====================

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

// ---------- accionesDeOrden (celular) ----------
// Flujo de ejemplo: Pendiente → En curso → Finalizada; Pendiente y En curso también pasan a Cancelada.
const ESTADOS = [
  { id: 1, nombre: 'Pendiente', inicial: true, cierre: false, siguientes: [4, 2] },
  { id: 2, nombre: 'En curso', inicial: false, cierre: false, siguientes: [3, 4] },
  { id: 3, nombre: 'Finalizada', inicial: false, cierre: true, siguientes: [] },
  { id: 4, nombre: 'Cancelada', inicial: false, cierre: true, siguientes: [] },
]
const nombres = (acciones) => acciones.map((accion) => accion.estado.nombre)

test('una OT que espera cuadrilla ofrece "asignar" y deja los estados en el menú, con la cancelación al final', () => {
  const { principal, menu } = accionesDeOrden({ id: 1, estadoId: 1, cuadrillaId: null }, ESTADOS)
  assert.deepEqual(principal, { tipo: 'asignar' })
  assert.deepEqual(nombres(menu), ['En curso', 'Cancelada'])
  assert.equal(menu[1].peligro, true)
  assert.equal(menu[0].peligro, undefined)
})

test('flujo normal: el primer destino es lo principal y la cancelación va al final del menú', () => {
  const { principal, menu } = accionesDeOrden({ id: 2, estadoId: 2, cuadrillaId: 5 }, ESTADOS)
  assert.deepEqual(principal, { tipo: 'estado', estado: ESTADOS[2] })
  assert.deepEqual(nombres(menu), ['Cancelada'])
  // Pendiente con cuadrilla ya asignada: no espera cuadrilla
  const pendiente = accionesDeOrden({ id: 3, estadoId: 1, cuadrillaId: 5 }, ESTADOS)
  assert.equal(pendiente.principal.estado.nombre, 'En curso')
  assert.deepEqual(nombres(pendiente.menu), ['Cancelada'])
})

test('si el único destino es cancelar, no hay principal y la cancelación queda en el menú', () => {
  const estados = [{ id: 1, nombre: 'Pendiente', inicial: false, siguientes: [4] }, ESTADOS[3]]
  const { principal, menu } = accionesDeOrden({ id: 4, estadoId: 1, cuadrillaId: 1 }, estados)
  assert.equal(principal, null)
  assert.deepEqual(nombres(menu), ['Cancelada'])
  assert.equal(menu[0].peligro, true)
})

test('sin destinos (OT cerrada) no hay acciones', () => {
  assert.deepEqual(accionesDeOrden({ id: 5, estadoId: 3 }, ESTADOS), { principal: null, menu: [] })
  assert.deepEqual(accionesDeOrden({ id: 6, estadoId: 99 }, ESTADOS), { principal: null, menu: [] })
})

test('una OT sin enviar con número conserva sus acciones (como en la tabla)', () => {
  const { principal, menu } = accionesDeOrden({ id: 7, estadoId: 2, cuadrillaId: 5, sinEnviar: true }, ESTADOS)
  assert.equal(principal.estado.nombre, 'Finalizada')
  assert.deepEqual(nombres(menu), ['Cancelada'])
})

test('una OT nueva sin enviar (sin número) no tiene acciones', () => {
  assert.deepEqual(accionesDeOrden({ id: null, estadoId: 1, sinEnviar: true }, ESTADOS), { principal: null, menu: [] })
})

test('ofrece los mismos destinos que la tabla (los "siguientes" del estado), ni más ni menos', () => {
  for (const orden of [{ estadoId: 1, cuadrillaId: null }, { estadoId: 1, cuadrillaId: 2 }, { estadoId: 2 }, { estadoId: 3 }]) {
    const actual = ESTADOS.find((estado) => estado.id === orden.estadoId)
    const deLaTabla = actual.siguientes.map((id) => ESTADOS.find((estado) => estado.id === id).nombre).sort()
    const { principal, menu } = accionesDeOrden(orden, ESTADOS)
    const mias = [...(principal?.tipo === 'estado' ? [principal] : []), ...menu].map((accion) => accion.estado.nombre).sort()
    assert.deepEqual(mias, deLaTabla)
  }
})
