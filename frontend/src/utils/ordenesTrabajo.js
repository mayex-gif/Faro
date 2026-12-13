// Valores posibles de una OT (tienen que coincidir con los enums del backend)
// y el texto que se le muestra al usuario. Además, las listas llevan datos de
// presentación (ícono, ejemplo, ayuda, color) para dibujar las opciones como botones.
// Los `valor` y las `etiqueta` no se tocan: los usan el backend, las tablas, los filtros y los reportes.

export const TIPOS_TRABAJO = [
  { valor: 'PODA', etiqueta: 'Poda', icono: 'poda', ejemplo: 'Árboles y ramas' },
  { valor: 'CORTE_DE_PASTO', etiqueta: 'Corte de pasto', icono: 'pasto', ejemplo: 'Plazas, banquinas, canteros' },
  { valor: 'PINTURA', etiqueta: 'Pintura', icono: 'pintura', ejemplo: 'Bancos, cordones, juegos' },
  { valor: 'BACHEO', etiqueta: 'Bacheo', icono: 'bacheo', ejemplo: 'Pozos en calles' },
  { valor: 'LIMPIEZA', etiqueta: 'Limpieza', icono: 'limpieza', ejemplo: 'Basura, yuyos, escombros' },
  { valor: 'ALUMBRADO', etiqueta: 'Alumbrado', icono: 'luminaria', ejemplo: 'Luminarias apagadas o rotas' },
  { valor: 'OTRO', etiqueta: 'Otro', icono: 'otro', ejemplo: 'Algo que no está en la lista' },
]

export const ORIGENES = [
  { valor: 'RECLAMO_VECINAL', etiqueta: 'Reclamo vecinal' },
  { valor: 'PLAN_MANTENIMIENTO', etiqueta: 'Plan de mantenimiento' },
  { valor: 'ORDEN_DIRECTA', etiqueta: 'Orden directa' },
]

// OJO con `color`: es SOLO para objetos gráficos (puntito, franja, marca del mapa), nunca para texto.
// Es la paleta del mapa y la única fuente: COLORES_PRIORIDAD (utils/mapa.js) se arma desde acá.
// El amarillo de Media (#E5B200) sobre blanco no llega a 3:1, por eso donde se dibuja como puntito
// sobre fondo claro lleva un borde oscuro fino (ver .opcion-elegir__punto). La etiqueta va en var(--texto).
export const PRIORIDADES = [
  { valor: 'BAJA', etiqueta: 'Baja', ayuda: 'Cuando haya tiempo', color: '#1B9FB5' },
  { valor: 'MEDIA', etiqueta: 'Media', ayuda: 'Esta semana', color: '#E5B200' },
  { valor: 'ALTA', etiqueta: 'Alta', ayuda: 'En los próximos días', color: '#EA6A25' },
  { valor: 'URGENTE', etiqueta: 'Urgente', ayuda: 'Hoy: hay riesgo para alguien', color: '#C0262D' },
]

// Busca el texto para mostrar de un valor. Ej: etiqueta(TIPOS_TRABAJO, 'PODA') → 'Poda'
export function etiqueta(lista, valor) {
  return lista.find((opcion) => opcion.valor === valor)?.etiqueta ?? valor
}

// Texto del pie del formulario de Nueva OT: dice qué falta elegir o, si está todo, qué orden se va a crear.
// Solo devuelve el texto; el componente decide cómo mostrarlo. Orden de prioridad: tipo, lugar, prioridad.
// El lugarId del formulario es un texto y el id del lugar un número, por eso se comparan como texto.
// Ej: resumenDeLaOrden({ tipo: 'PODA', lugarId: '3', prioridad: 'ALTA' }, [{ id: 3, nombre: 'Plaza principal' }])
//     → 'Poda en Plaza principal · prioridad alta'
export function resumenDeLaOrden(datos, lugares) {
  if (!datos.tipo) return 'Elegí el tipo de trabajo'
  const lugar = lugares.find((opcion) => String(opcion.id) === String(datos.lugarId))
  if (!lugar) return 'Elegí el lugar'
  if (!datos.prioridad) return 'Elegí la prioridad'
  return `${etiqueta(TIPOS_TRABAJO, datos.tipo)} en ${lugar.nombre} · prioridad ${etiqueta(PRIORIDADES, datos.prioridad).toLowerCase()}`
}

// "2026-10-01T18:50:05" → "1/10/26, 18:50"
export function formatearFecha(fechaIso) {
  if (!fechaIso) return '—'
  return new Date(fechaIso).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })
}

// Diferencia mínima entre "se cargó" y "llegó al servidor" para avisar que se cargó sin señal.
// Con señal, las dos fechas las pone el mismo @PrePersist del backend, una detrás de la otra,
// así que difieren en microsegundos. El umbral solo evita mostrar el aviso en una orden cargada
// sin señal que sincronizó casi enseguida, donde el dato no le dice nada a nadie.
export const UMBRAL_SINCRONIZACION_DEMORADA_MS = 2 * 60 * 1000

// Si la orden se cargó sin señal y tardó en llegar, devuelve { recibidaEn }; si no, null.
// Las órdenes viejas y las que siguen en la cola sin enviar no tienen recibidaEn: dan null.
export function sincronizacionDemorada(orden) {
  if (!orden?.fechaCreacion || !orden?.recibidaEn) return null
  const demora = new Date(orden.recibidaEn) - new Date(orden.fechaCreacion)
  // NaN (fecha que no parsea) no es >= umbral, así que también cae en null
  if (!(demora >= UMBRAL_SINCRONIZACION_DEMORADA_MS)) return null
  return { recibidaEn: orden.recibidaEn }
}
