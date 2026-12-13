// Valor especial del filtro de estado: todas las órdenes que todavía no se cerraron.
export const ESTADO_ABIERTAS = 'abiertas'

export const FILTROS_ORDENES_VACIOS = {
  texto: '',
  prioridad: '',
  estadoId: '',
  tipo: '',
  origen: '',
  lugarId: '',
  desde: '',
  hasta: '',
}

export function rangoFechasValido(filtros) {
  return !filtros.desde || !filtros.hasta || filtros.desde <= filtros.hasta
}

function normalizar(texto) {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

// Se aplican todos los criterios a la vez, sobre la lista ya descargada.
// No cambia los registros ni su orden (más recientes primero).
// "estados" es opcional: solo hace falta para el filtro "abiertas" (sin estados, ese filtro no descarta nada).
export function filtrarOrdenes(ordenes, filtros, estados) {
  if (!rangoFechasValido(filtros)) return []
  const busqueda = normalizar(filtros.texto.trim())
  const soloAbiertas = filtros.estadoId === ESTADO_ABIERTAS && estados?.length > 0
  const cerrados = new Set((estados ?? []).filter((estado) => estado.cierre).map((estado) => String(estado.id)))

  return ordenes.filter((orden) => {
    const texto = `${orden.id} ${orden.descripcion ?? ''} ${orden.lugarNombre ?? ''}`
    if (busqueda && !normalizar(texto).includes(busqueda)) return false
    if (filtros.prioridad && orden.prioridad !== filtros.prioridad) return false
    if (filtros.estadoId === ESTADO_ABIERTAS) {
      if (soloAbiertas && cerrados.has(String(orden.estadoId))) return false
    } else if (filtros.estadoId && String(orden.estadoId) !== filtros.estadoId) return false
    if (filtros.tipo && orden.tipo !== filtros.tipo) return false
    if (filtros.origen && orden.origen !== filtros.origen) return false
    if (filtros.lugarId && String(orden.lugarId) !== filtros.lugarId) return false

    // El backend envía fechaCreacion como fecha/hora local de Argentina.
    // Comparar YYYY-MM-DD incluye todo el día, sin convertir zonas horarias.
    const fecha = (orden.fechaCreacion ?? '').slice(0, 10)
    if ((filtros.desde || filtros.hasta) && !fecha) return false
    if (filtros.desde && fecha < filtros.desde) return false
    if (filtros.hasta && fecha > filtros.hasta) return false
    return true
  })
}

// Texto de la pastilla de un filtro: el nombre del filtro si no hay nada elegido, si no la opción elegida.
// opciones: [{ valor, nombre }] (también se acepta "etiqueta", como en PRIORIDADES).
export function textoPastilla(nombreFiltro, valor, opciones = []) {
  if (valor == null || valor === '') return nombreFiltro
  if (valor === ESTADO_ABIERTAS) return 'Abiertas'
  const opcion = opciones.find((o) => String(o.valor) === String(valor))
  return opcion?.nombre ?? opcion?.etiqueta ?? nombreFiltro
}
