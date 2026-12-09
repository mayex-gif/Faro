// El formulario de Nueva OT en el celular es como un trámite en ventanilla: una pregunta por vez.
// Este archivo es el cartel que dice "primero esta ventanilla, después la otra" y qué datos se piden en cada una.
//
// IMPORTANTE: acá NO se valida nada. Las reglas (qué es obligatorio, qué mensaje se muestra) viven en validar()
// de components/FormularioOrden.jsx, que es la única fuente de verdad. Este archivo solo REPARTE: recibe los
// errores que validar() ya encontró y dice a qué paso pertenece cada uno.
// Son funciones puras, sin React.

// Los pasos, en orden. "revisar" es la pantalla final: no es una pregunta, así que no cuenta en "2 de 4".
export const PASOS_ORDEN = ['tipo', 'lugar', 'prioridad', 'detalle', 'revisar']

// Qué campos (las claves de datos y de los errores) se muestran en cada paso.
// Ojo: 'tipo' también es la clave donde cae el error del tipo de trabajo de una programación
// (validarProgramacion renombra tipoTrabajo a tipo), por eso 'tipo' está en el paso 'tipo' y no en 'detalle'.
export const CAMPOS_POR_PASO = {
  tipo: ['tipo'],
  lugar: ['lugarId', 'modoUbicacion', 'calleEntre1', 'calleEntre2', 'altura', 'tramo'],
  prioridad: ['prioridad'],
  detalle: ['descripcion', 'origen', 'montoAproximado', 'frecuencia', 'diaSemana', 'fechaInicio', 'fechaFin'],
  revisar: [],
}

// Cantidad de pasos con pregunta (todos menos "revisar"): es el "4" de "Nueva orden · 2 de 4".
export const TOTAL_PASOS = PASOS_ORDEN.length - 1

function esPasoConocido(paso) {
  return typeof paso === 'string' && Object.hasOwn(CAMPOS_POR_PASO, paso)
}

// De todos los errores, devuelve solo los de un paso. Ignora los que no tienen mensaje (corregidos = undefined).
// Un paso desconocido (o "revisar") no tiene campos: devuelve {}.
export function erroresDelPaso(paso, errores) {
  if (!esPasoConocido(paso) || !errores) return {}
  const campos = CAMPOS_POR_PASO[paso]
  return Object.fromEntries(Object.entries(errores).filter(([campo, texto]) => texto && campos.includes(campo)))
}

// El paso que sigue. En el último devuelve el mismo; con un paso desconocido, el primero (nunca undefined).
export function pasoSiguiente(paso) {
  const posicion = PASOS_ORDEN.indexOf(paso)
  if (posicion === -1) return PASOS_ORDEN[0]
  return PASOS_ORDEN[Math.min(posicion + 1, PASOS_ORDEN.length - 1)]
}

// El paso anterior. En el primero devuelve el mismo; con un paso desconocido, el primero (nunca undefined).
export function pasoAnterior(paso) {
  const posicion = PASOS_ORDEN.indexOf(paso)
  if (posicion === -1) return PASOS_ORDEN[0]
  return PASOS_ORDEN[Math.max(posicion - 1, 0)]
}

// Cuánto se avanzó, de 0 a 100: 20, 40, 60, 80 y 100 ("revisar"). Un paso desconocido da 0.
export function porcentajeAvance(paso) {
  const posicion = PASOS_ORDEN.indexOf(paso)
  if (posicion === -1) return 0
  return Math.round(((posicion + 1) / PASOS_ORDEN.length) * 100)
}

// El número para mostrar ("2" en "2 de 4"). Devuelve null en "revisar" (no es una pregunta) y en pasos desconocidos:
// quien lo use no tiene que mostrar ningún número en esos casos.
export function numeroDePaso(paso) {
  const posicion = PASOS_ORDEN.indexOf(paso)
  return posicion === -1 || posicion >= TOTAL_PASOS ? null : posicion + 1
}

// El primer paso (en el orden de PASOS_ORDEN, no en el del objeto) que tiene algún error, o null si no hay.
// Sirve para volver al paso del problema cuando el backend rechaza la orden.
export function primerPasoConError(errores) {
  return PASOS_ORDEN.find((paso) => Object.keys(erroresDelPaso(paso, errores)).length > 0) ?? null
}

// Con qué paso arranca: al editar una OT se entra directo a "revisar" (con "Cambiar" en cada dato).
export function pasoInicial({ editando } = {}) {
  return editando ? 'revisar' : 'tipo'
}
