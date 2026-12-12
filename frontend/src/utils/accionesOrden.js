// En un archivo aparte (y no en ordenesTrabajo.js) para no armar un ciclo de imports:
// asignacion.js ya importa PRIORIDADES de ordenesTrabajo.js.
import { esperaCuadrilla } from './asignacion.js'
import { esCancelacion } from './cierreOrden.js'

// Las acciones de estado de una OT en el celular: un botón principal y el resto detrás de "⋯".
// Los destinos son los mismos que ofrece una fila de TablaOrdenes (los "siguientes" del estado actual, en ese orden):
// acá solo se reparten, no se agrega ni se quita ninguno.
// - Si la OT espera cuadrilla, lo principal es asignarla ({ tipo: 'asignar' }) y todos los destinos van al menú.
// - Si no, lo principal es el primer destino que no cancela.
// - La cancelación (si existe) va siempre al final del menú, marcada como "peligro".
// - Una OT nueva cargada sin señal (todavía sin número) no tiene acciones. Una con número cuyo estado se cambió sin señal
//   (sinEnviar con id) las conserva, igual que en la tabla.
export function accionesDeOrden(orden, estados = []) {
  if (orden.sinEnviar && orden.id == null) return { principal: null, menu: [] }
  const actual = estados.find((estado) => estado.id === orden.estadoId)
  const destinos = (actual?.siguientes ?? []).map((id) => estados.find((estado) => estado.id === id)).filter(Boolean)
  const normales = destinos.filter((estado) => !esCancelacion(estado))
  const cancelaciones = destinos.filter((estado) => esCancelacion(estado))

  const enMenu = (estado) => ({ tipo: 'estado', estado })
  const alFinal = cancelaciones.map((estado) => ({ tipo: 'estado', estado, peligro: true }))
  if (esperaCuadrilla(orden, estados)) return { principal: { tipo: 'asignar' }, menu: [...normales.map(enMenu), ...alFinal] }
  const principal = normales[0] ? { tipo: 'estado', estado: normales[0] } : null
  return { principal, menu: [...normales.slice(1).map(enMenu), ...alFinal] }
}
