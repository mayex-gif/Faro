// Funciones para hablar con el backend del Gasto del día (ver GastoDiarioController.java).
// Quién puede qué: ver la caja, cerrar el día y los partes son del encargado; cargar o ver "mis extras", también el capataz
// (ver utils/permisos.js → puedeVer('gastoDiario'), puedeCerrarDia, puedeCargarGastoExtra).
import { pedir, pedirArchivo } from './cliente.js'

// GET: la caja de un día ("AAAA-MM-DD"; sin fecha, hoy). Responde { fecha, cerrado, cerradoEn, forma, cerradoPor,
//   ordenes, extras, totalOrdenes, totalExtras, total, totalAlCerrar, ajustesPosteriores }.
export function obtenerGastoDiario(fecha) {
  const consulta = fecha ? `?fecha=${encodeURIComponent(fecha)}` : ''
  return pedir(`/gasto-diario${consulta}`)
}

// GET: { total, cantidadOrdenes } de hoy, para el botón "Gasto de hoy"
export function obtenerResumenDeHoy() {
  return pedir('/gasto-diario/hoy/resumen')
}

// GET: los gastos extra de hoy de quien pregunta (modo capataz)
export function obtenerMisExtras() {
  return pedir('/gasto-diario/mis-extras')
}

// POST: carga un gasto extra. fecha es opcional y solo la usa el encargado (el capataz siempre carga en hoy).
export function crearGastoExtra({ concepto, monto, fecha }) {
  const cuerpo = { concepto, monto, ...(fecha ? { fecha } : {}) }
  return pedir('/gasto-diario/extras', { method: 'POST', body: JSON.stringify(cuerpo) })
}

// DELETE: borra un gasto extra (204, sin contenido)
export function borrarGastoExtra(id) {
  return pedir(`/gasto-diario/extras/${id}`, { method: 'DELETE' })
}

// POST: cierre manual del día. Responde { fecha, cerradoEn, forma, cerradoPor, totalAlCerrar }.
export function cerrarDia(fecha) {
  return pedir(`/gasto-diario/${encodeURIComponent(fecha)}/cerrar`, { method: 'POST' })
}

// GET: los partes diarios del período. parametros: el URLSearchParams que arma parametrosReporte(periodo, { conGranularidad: false })
export function obtenerPartesDiarios(parametros) {
  return pedir(`/gasto-diario/partes?${parametros.toString()}`)
}

// GET: CSV de los partes diarios. Devuelve { contenido (Blob), nombre }.
export function descargarPartesDiarios(parametros) {
  return pedirArchivo(`/gasto-diario/partes/csv?${parametros.toString()}`, 'partes-diarios.csv')
}
