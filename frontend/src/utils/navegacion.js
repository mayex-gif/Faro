// Cómo se ordena la navegación de FARO (propuesta A "El mapa primero", aprobada por el equipo el 14/10/2026).
// Solo datos y funciones puras, así se pueden probar con "npm test".
// Qué componente se dibuja para cada clave lo decide App.jsx (PAGINAS).

// La pantalla con la que arranca FARO: todo gira alrededor de los lugares.
export const INICIO = 'mapa'

// Las tres secciones que siempre están a la vista: arriba en la compu, abajo en el celular.
export const SECCIONES = [
  { clave: 'mapa', titulo: 'Mapa', icono: 'mapa' },
  { clave: 'ordenes', titulo: 'Trabajos', icono: 'orden' },
  { clave: 'asignacion', titulo: 'Cuadrillas', icono: 'cuadrilla' },
]

// Lo que queda en el menú "Más". Mis tareas sale de acá cuando haya login y roles
// (cada capataz va a entrar directo a sus tareas).
export const MAS = [
  { clave: 'gastoDiario', titulo: 'Gasto del día', icono: 'caja' },
  { clave: 'infraestructura', titulo: 'Infraestructura', icono: 'infraestructura' },
  { clave: 'luminarias', titulo: 'Luminarias', icono: 'luminaria' },
  { clave: 'tareas', titulo: 'Mis tareas', icono: 'tareas' },
  { clave: 'usuarios', titulo: 'Usuarios', icono: 'usuario' },
  { clave: 'mantenimiento', titulo: 'Mantenimiento periódico', icono: 'mantenimiento' },
  { clave: 'auditoria', titulo: 'Auditoría', icono: 'auditoria' },
  { clave: 'reportes', titulo: 'Reportes', icono: 'reportes' },
]

// Pantallas que existen pero no están en el menú: se llega desde otra pantalla.
// La Ficha histórica completa se abre con "Ver toda la historia" (ficha del mapa), "Ficha" (Infraestructura)
// o desde Mis tareas, siempre con el lugar ya elegido.
export const FUERA_DEL_MENU = [
  { clave: 'ficha', titulo: 'Ficha histórica', icono: 'historial' },
]

// El botón "+ Nuevo": cada opción lleva a la pantalla que tiene ese formulario.
export const NUEVO = [
  { clave: 'ordenes', titulo: 'Nueva orden de trabajo', icono: 'orden' },
  { clave: 'infraestructura', titulo: 'Nuevo lugar', icono: 'lugar' },
  { clave: 'luminarias', titulo: 'Nueva luminaria', icono: 'luminaria' },
]

// Opción extra del "+ Nuevo" en el celular. No es una pantalla: lleva al mapa, listo para marcar el lugar.
export const AGREGAR_EN_MAPA = { clave: 'agregar-lugar', titulo: 'Marcar un lugar en el mapa', icono: 'lugar' }

// Las opciones del "+ Nuevo" para este usuario. En el celular, con permiso para agregar lugares,
// se suma "Marcar un lugar en el mapa" justo después de la orden (o al principio si no hay orden).
// Devuelve una lista nueva: no modifica la que recibe.
export function opcionesNuevo(nuevas, { esCelular = false, puedeAgregar = false } = {}) {
  if (!esCelular || !puedeAgregar) return nuevas
  const posicion = nuevas.findIndex((opcion) => opcion.clave === 'ordenes')
  return [...nuevas.slice(0, posicion + 1), AGREGAR_EN_MAPA, ...nuevas.slice(posicion + 1)]
}

// A qué pantalla va cada opción del "+ Nuevo": [pantalla, datos que se le pasan]. "vez" cambia en cada toque.
export function destinoDeNuevo(clave, vez) {
  if (clave === AGREGAR_EN_MAPA.clave) return ['mapa', { agregar: true, vez }]
  if (clave === 'ordenes') return ['ordenes', { nueva: vez }]
  return [clave, {}]
}

// ¿La pantalla está dentro de "Más"? (para marcar "Más" como la sección actual)
export function estaEnMas(clave) {
  return MAS.some((seccion) => seccion.clave === clave)
}

// Nombre de la pantalla para la pestaña del navegador: "Trabajos | FARO"
export function tituloDe(clave) {
  return [...SECCIONES, ...MAS, ...FUERA_DEL_MENU].find((seccion) => seccion.clave === clave)?.titulo ?? 'FARO'
}

// Pantallas que ocupan todo el lugar debajo de la barra (sin márgenes ni pie de página): el mapa.
const PANTALLA_COMPLETA = ['mapa']

export function esPantallaCompleta(clave) {
  return PANTALLA_COMPLETA.includes(clave)
}
