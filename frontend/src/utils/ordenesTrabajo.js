// Valores posibles de una OT (tienen que coincidir con los enums del backend)
// y el texto que se le muestra al usuario.

export const TIPOS_TRABAJO = [
  { valor: 'PODA', etiqueta: 'Poda' },
  { valor: 'CORTE_DE_PASTO', etiqueta: 'Corte de pasto' },
  { valor: 'PINTURA', etiqueta: 'Pintura' },
  { valor: 'BACHEO', etiqueta: 'Bacheo' },
  { valor: 'LIMPIEZA', etiqueta: 'Limpieza' },
  { valor: 'ALUMBRADO', etiqueta: 'Alumbrado' },
  { valor: 'OTRO', etiqueta: 'Otro' },
]

export const ORIGENES = [
  { valor: 'RECLAMO_VECINAL', etiqueta: 'Reclamo vecinal' },
  { valor: 'PLAN_MANTENIMIENTO', etiqueta: 'Plan de mantenimiento' },
  { valor: 'ORDEN_DIRECTA', etiqueta: 'Orden directa' },
]

export const PRIORIDADES = [
  { valor: 'BAJA', etiqueta: 'Baja' },
  { valor: 'MEDIA', etiqueta: 'Media' },
  { valor: 'ALTA', etiqueta: 'Alta' },
  { valor: 'URGENTE', etiqueta: 'Urgente' },
]

// Busca el texto para mostrar de un valor. Ej: etiqueta(TIPOS_TRABAJO, 'PODA') → 'Poda'
export function etiqueta(lista, valor) {
  return lista.find((opcion) => opcion.valor === valor)?.etiqueta ?? valor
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
