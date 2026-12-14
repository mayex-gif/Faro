// Reglas de "Mis tareas" (el capataz, desde el celular). Funciones puras: no tocan la pantalla.
import { PRIORIDADES } from './ordenesTrabajo.js'

function pesoPrioridad(prioridad) {
  return PRIORIDADES.findIndex((opcion) => opcion.valor === prioridad)
}

// Las tareas de una cuadrilla son las órdenes que tiene asignadas y todavía no se cerraron.
// Primero las más urgentes y, a igual prioridad, las más antiguas.
// OJO: depende de que el backend informe "cuadrillaId" en cada OT (ver CONTRATO_CUADRILLAS.md).
export function tareasDeCuadrilla(ordenes, estados, cuadrillaId) {
  if (cuadrillaId == null || cuadrillaId === '') return []
  const cierre = new Set(estados.filter((estado) => estado.cierre).map((estado) => estado.id))

  return ordenes
    .filter((orden) => orden.cuadrillaId != null && Number(orden.cuadrillaId) === Number(cuadrillaId))
    .filter((orden) => !cierre.has(orden.estadoId))
    .sort((a, b) =>
      pesoPrioridad(b.prioridad) - pesoPrioridad(a.prioridad)
      || (a.fechaCreacion ?? '').localeCompare(b.fechaCreacion ?? '')
      || a.id - b.id)
}

// Qué puede hacer el capataz con una tarea, según los caminos que permite el flujo configurado en el backend.
// - No se ofrece volver a un estado inicial ("Pendiente"): eso lo decide quien coordina.
// - La acción "principal" es el primer paso hacia adelante en el orden del flujo
//   (ej: Planificada → En curso; En curso → Finalizada). Las demás quedan como "otras opciones".
// Convención a confirmar con el backend: el orden de GET /api/estados-orden es el orden del flujo.
export function accionesDeTarea(orden, estados) {
  const posicion = new Map(estados.map((estado, indice) => [estado.id, indice]))
  const actual = estados.find((estado) => estado.id === orden.estadoId)

  const destinos = (actual?.siguientes ?? [])
    .map((id) => estados.find((estado) => estado.id === id))
    .filter((estado) => estado && !estado.inicial)
    .sort((a, b) => posicion.get(a.id) - posicion.get(b.id))

  return { principal: destinos[0] ?? null, otras: destinos.slice(1) }
}

// Texto del botón. Sin nombres de estado escritos a mano: si el destino cierra la tarea es "Finalizar",
// si no, "Iniciar". Las otras opciones usan el nombre del estado que informa el backend.
export function textoAccion(estado, esPrincipal) {
  if (!esPrincipal) return `Pasar a ${estado.nombre}`
  return estado.cierre ? 'Finalizar tarea' : 'Iniciar tarea'
}

// Las tareas que se finalizaron o cancelaron SIN SEÑAL y todavía no llegaron al servidor (marcadas "sinEnviar").
// Siguen a la vista, sin botones, hasta que se envían: si no, la tarjeta desaparece y parece que no pasó nada.
export function cerradasSinEnviar(ordenes, estados, cuadrillaId) {
  if (cuadrillaId == null || cuadrillaId === '') return []
  const cierre = new Set(estados.filter((estado) => estado.cierre).map((estado) => estado.id))
  return ordenes.filter((orden) => orden.sinEnviar && cierre.has(orden.estadoId)
    && orden.cuadrillaId != null && Number(orden.cuadrillaId) === Number(cuadrillaId))
}

// Línea de arriba de "Mis tareas": "Cuadrilla Verde · 3 tareas · al día 10:42".
// Si el nombre ya empieza con "Cuadrilla" no se repite. "hora" ya viene formateada (ej: "10:42").
export function resumenMisTareas({ cuadrilla, cantidad, hora } = {}) {
  const nombre = typeof cuadrilla === 'string' ? cuadrilla.trim() : ''
  if (!nombre) return 'Sin cuadrilla asignada'
  const titulo = /^cuadrilla\b/i.test(nombre) ? nombre : `Cuadrilla ${nombre}`
  const tareas = cantidad === 1 ? '1 tarea' : cantidad === 0 ? 'sin tareas' : `${cantidad} tareas`
  return `${titulo} · ${tareas}${hora ? ` · al día ${hora}` : ''}`
}

// La tarea que se muestra en "Tu próxima tarea · n de N". Con ‹ › se da la vuelta: después de la última va la primera.
export function tareaEnPosicion(tareas, indice) {
  const total = tareas?.length ?? 0
  if (total === 0) return { tarea: null, numero: 0, total: 0 }
  const posicion = ((Math.trunc(indice) || 0) % total + total) % total
  return { tarea: tareas[posicion], numero: posicion + 1, total }
}

// El estado pedido (por ejemplo desde un enlace) solo se acepta si es la acción principal de la tarea,
// la misma que el botón de la tarjeta. Si no, null.
export function accionPedida(orden, estados, estadoIdPedido) {
  if (!orden || estadoIdPedido == null || estadoIdPedido === '') return null
  const { principal } = accionesDeTarea(orden, estados)
  return principal && String(principal.id) === String(estadoIdPedido) ? principal : null
}

// Número de cada lugar en el mapa: el de su tarea más urgente (las tareas ya vienen ordenadas por urgencia).
// La clave es texto porque lugarId llega como número o como texto.
// Las tareas sin lugar se saltean, pero cuentan: así el número coincide con "n de N".
export function numerosPorLugar(tareas) {
  const numeros = new Map()
  ;(tareas ?? []).forEach((tarea, indice) => {
    if (tarea.lugarId == null || tarea.lugarId === '') return
    const clave = String(tarea.lugarId)
    if (!numeros.has(clave)) numeros.set(clave, indice + 1)
  })
  return numeros
}
