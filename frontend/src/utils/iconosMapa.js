// Íconos de las OT en el mapa: qué círculos se muestran y dónde van.
// Son funciones puras (sin Leaflet ni pantalla): reciben los resúmenes de utils/mapa.js (agruparPorLugar,
// y conTramos en las calles) y devuelven datos simples, así se pueden probar con "npm test".
import { PRIORIDADES, TIPOS_TRABAJO } from './ordenesTrabajo.js'
import { aspectoDelTipo } from './historia.js'
import { COLOR_SIN_TRABAJOS, colorDelResumen } from './mapa.js'
import { TRAZOS_ICONOS } from './trazosIconos.js'
import { largoDe, puntoEn } from './tramos.js'

// Mismo valor que ZOOM_MINIMO_TRAMO en MapaLugares.jsx: de más lejos los círculos se amontonan.
export const ZOOM_ICONOS_ORDENES = 16
export function seVenIconos(zoom) {
  return zoom >= ZOOM_ICONOS_ORDENES
}

// Más tipos que esto → los que sobran se juntan en un círculo "+N".
export const MAXIMO_CIRCULOS = 3

const TIPO_GENERICO = 'OTRO'
const TIPOS_CONOCIDOS = new Set(TIPOS_TRABAJO.map((tipo) => tipo.valor))

/**
 * Agrupa las OT de un lugar por tipo, en orden de aparición. Como vienen ordenadas por urgencia,
 * el primer tipo es el más urgente y "principal" es la OT más urgente de ese tipo.
 * Un tipo desconocido (o vacío) cuenta como "Otro", así nunca salen dos círculos de "Otro".
 * @returns {{ grupos: Array<{ tipo, cantidad, principal }>, resto: Array }} grupos = los que se dibujan;
 *   resto = los tipos que no entran en MAXIMO_CIRCULOS (van en el "+N")
 */
export function gruposPorTipo(ordenes) {
  const porTipo = new Map()
  for (const orden of ordenes ?? []) {
    const tipo = TIPOS_CONOCIDOS.has(orden?.tipo) ? orden.tipo : TIPO_GENERICO
    const grupo = porTipo.get(tipo)
    if (grupo) grupo.cantidad += 1
    else porTipo.set(tipo, { tipo, cantidad: 1, principal: orden })
  }
  const todos = [...porTipo.values()]
  return { grupos: todos.slice(0, MAXIMO_CIRCULOS), resto: todos.slice(MAXIMO_CIRCULOS) }
}

// ===================== Geometría (GeoJSON: [longitud, latitud]) =====================

export function esPunto(c) {
  return Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1])
}

/**
 * El centro de un Polygon GeoJSON: el centroide de su área (no el centro de su caja, que en un polígono
 * en "L" cae afuera del dibujo). Si no tiene área (puntos repetidos o en línea), el centro de su caja.
 * @returns {[number, number] | null} [longitud, latitud]; null si no es un polígono válido
 */
export function centroDelPoligono(geometria) {
  if (geometria?.type !== 'Polygon' || !Array.isArray(geometria.coordinates)) return null
  const anillo = geometria.coordinates[0]
  if (!Array.isArray(anillo) || anillo.length < 3 || !anillo.every(esPunto)) return null

  // Se resta el primer punto para no perder precisión con números grandes (-64.14, -31.4)
  const [x0, y0] = anillo[0]
  let doble = 0
  let cx = 0
  let cy = 0
  for (let i = 0; i < anillo.length; i++) {
    const [xa, ya] = [anillo[i][0] - x0, anillo[i][1] - y0]
    const [xb, yb] = [anillo[(i + 1) % anillo.length][0] - x0, anillo[(i + 1) % anillo.length][1] - y0]
    const cruz = xa * yb - xb * ya
    doble += cruz
    cx += (xa + xb) * cruz
    cy += (ya + yb) * cruz
  }
  // 1e-14 grados² es una fracción de centímetro cuadrado: ahí ya no hay área
  if (Math.abs(doble) > 1e-14) return [x0 + cx / (3 * doble), y0 + cy / (3 * doble)]

  const lngs = anillo.map(([lng]) => lng)
  const lats = anillo.map(([, lat]) => lat)
  return [(Math.min(...lngs) + Math.max(...lngs)) / 2, (Math.min(...lats) + Math.max(...lats)) / 2]
}

/**
 * El punto a la mitad del largo de una LineString o MultiLineString (medido por largo, no por vértices;
 * en una MultiLineString, sobre la suma de todas sus partes). Reusa largoDe y puntoEn de tramos.js,
 * que ya miden en metros con las coordenadas [longitud, latitud] de GeoJSON.
 * @returns {[number, number] | null} [longitud, latitud]; null si no hay línea con largo
 */
export function puntoMedioDeLinea(geometria) {
  let partes = []
  if (geometria?.type === 'LineString') partes = [geometria.coordinates]
  else if (geometria?.type === 'MultiLineString') partes = geometria.coordinates
  if (!Array.isArray(partes)) return null

  const lineas = partes.filter(Array.isArray).map((coordinates) => ({ type: 'LineString', coordinates }))
  const largos = lineas.map((linea) => largoDe(linea))
  const total = largos.reduce((suma, largo) => suma + largo, 0)
  if (!(total > 0)) return null

  let resta = total / 2
  for (let i = 0; i < lineas.length; i++) {
    if (resta <= largos[i]) return puntoEn(lineas[i], resta)
    resta -= largos[i]
  }
  return null
}

// ===================== Marcas =====================

/**
 * Dónde van los círculos de un lugar y qué OT lleva cada grupo.
 * @returns {Array<{ clave: string, punto: [number, number], ordenes: Array }>}
 *   punto va en orden de LEAFLET: [latitud, longitud] (GeoJSON viene al revés: [longitud, latitud]).
 *   ordenes mantiene el orden de urgencia. Si no se puede calcular un punto, esa marca no sale.
 * - Espacio verde (polígono): una marca en el centro, con todas las OT.
 * - Calle: una marca por tramo, en el medio del tramo; las OT sin tramo (toda la calle, tramo no encontrado
 *   o calle sin resumen.tramos, como las MultiLineString) van juntas en el medio de la calle.
 * - Lugar o calle guardado como un punto suelto (Point): una marca en ese punto, con todas las OT.
 *   Si las coordenadas del punto están mal, sin marcas.
 * - Luminarias (la geometría que sea) y geometrías raras: sin marcas (las luminarias ya tienen su poste).
 */
export function marcasDelLugar(resumen) {
  const lugar = resumen?.lugar
  const ordenes = resumen?.ordenes
  if (!lugar || lugar.tipo === 'LUMINARIA' || !Array.isArray(ordenes) || ordenes.length === 0) return []

  const geometria = lugar.ubicacion
  if (geometria?.type === 'Polygon') {
    return armarMarcas([{ clave: `${lugar.id}-todo`, punto: centroDelPoligono(geometria), ordenes }])
  }
  if (geometria?.type === 'Point') {
    const punto = esPunto(geometria.coordinates) ? geometria.coordinates : null
    return armarMarcas([{ clave: `${lugar.id}-punto`, punto, ordenes }])
  }
  if (geometria?.type !== 'LineString' && geometria?.type !== 'MultiLineString') return []

  const tramoPorOrden = new Map()
  for (const tramo of Array.isArray(resumen.tramos) ? resumen.tramos : []) {
    if (tramo?.orden && tramo.geometria?.type === 'LineString' && puntoMedioDeLinea(tramo.geometria)) {
      tramoPorOrden.set(tramo.orden.id, tramo.geometria)
    }
  }

  // Un grupo por tramo (mismas coordenadas), en orden de aparición; las OT sin tramo, en el grupo de la calle
  const grupos = new Map()
  for (const orden of ordenes) {
    const tramo = tramoPorOrden.get(orden?.id)
    const clave = tramo ? `${lugar.id}-tramo-${JSON.stringify(tramo.coordinates)}` : `${lugar.id}-calle`
    if (!grupos.has(clave)) grupos.set(clave, { clave, punto: puntoMedioDeLinea(tramo ?? geometria), ordenes: [] })
    grupos.get(clave).ordenes.push(orden)
  }
  return armarMarcas([...grupos.values()])
}

// Pasa el punto de GeoJSON [lng, lat] al de Leaflet [lat, lng] y descarta las marcas sin punto.
function armarMarcas(marcas) {
  return marcas
    .filter((marca) => marca.punto)
    .map(({ clave, punto, ordenes }) => ({ clave, punto: [punto[1], punto[0]], ordenes }))
}

// ===================== HTML de la marca =====================
// Leaflet pone el HTML del divIcon con innerHTML: todo dato que entre acá se escapa o sale de una lista fija
// (clases de aspectoDelTipo, trazos de TRAZOS_ICONOS, números enteros, colores validados).

/** Escapa el texto para meterlo en HTML (contenido o atributos entre comillas). */
export function escaparHtml(texto) {
  return String(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

const COLOR_HEXADECIMAL = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i

/**
 * Devuelve el color solo si es hexadecimal (#abc, #aabbcc, con o sin transparencia); si no, el gris de "sin trabajos".
 * En el modo "por estado" el color viene del backend y un estado se puede configurar con cualquier texto:
 * sin esta validación, ese texto iría tal cual al atributo style del HTML.
 */
export function colorSeguro(color) {
  return typeof color === 'string' && COLOR_HEXADECIMAL.test(color) ? color : COLOR_SIN_TRABAJOS
}

// Los grupos que se dibujan seguidos de los que van al "+N": todos los tipos, en orden de urgencia.
function todosLosTipos(ordenes) {
  const { grupos, resto } = gruposPorTipo(ordenes)
  return { grupos, resto, todos: [...grupos, ...resto] }
}

/**
 * El texto de la marca para lectores de pantalla. Nombra todos los tipos, también los del "+N".
 * Ej.: "Pintura, prioridad media; Corte de pasto, 2 órdenes"
 */
export function textoMarcaOrdenes(ordenes) {
  return todosLosTipos(ordenes).todos.map((grupo) => {
    const nombre = aspectoDelTipo(grupo.tipo).etiqueta
    if (grupo.cantidad > 1) return `${nombre}, ${grupo.cantidad} órdenes`
    const prioridad = PRIORIDADES.find((opcion) => opcion.valor === grupo.principal?.prioridad)
    return prioridad ? `${nombre}, prioridad ${prioridad.etiqueta.toLowerCase()}` : nombre
  }).join('; ')
}

// Medidas de la marca en px. Tienen que coincidir con .circulo-orden y .marca-ordenes de estilos-iconos-mapa.css.
export const DIAMETRO_CIRCULO = 30
export const SEPARACION_CIRCULOS = 4

/** [ancho, alto] en px de la marca; Leaflet lo usa como iconSize para poder centrarla. Sin OT: [0, 0]. */
export function tamanoMarca(ordenes) {
  const { grupos, resto } = todosLosTipos(ordenes)
  const circulos = grupos.length + (resto.length ? 1 : 0)
  if (circulos === 0) return [0, 0]
  return [circulos * DIAMETRO_CIRCULO + (circulos - 1) * SEPARACION_CIRCULOS, DIAMETRO_CIRCULO]
}

/**
 * El HTML de la marca: un círculo por tipo (borde = color de la OT más urgente de ese tipo, igual que el lugar),
 * con un numerito si hay más de una OT del tipo, y un círculo gris "+N" si sobran tipos.
 * @param {Array} ordenes las OT de la marca, ordenadas por urgencia
 * @param {'prioridad'|'estado'} modoColor
 * @returns {string} '' si no hay OT
 */
export function htmlMarcaOrdenes(ordenes, modoColor) {
  const { grupos, resto } = todosLosTipos(ordenes)
  if (grupos.length === 0) return ''

  const circulos = grupos.map((grupo) => {
    const aspecto = aspectoDelTipo(grupo.tipo)
    const color = colorSeguro(colorDelResumen({ principal: grupo.principal }, modoColor))
    const numero = grupo.cantidad > 1 ? `<span class="numero-circulo">${Number(grupo.cantidad)}</span>` : ''
    return `<span class="circulo-orden ${aspecto.clase}" style="border-color:${color}" aria-hidden="true">`
      + '<svg class="icono-orden" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" '
      + 'stroke-linecap="round" stroke-linejoin="round" focusable="false">'
      + `<path d="${TRAZOS_ICONOS[aspecto.icono]}"/></svg>${numero}</span>`
  })
  const sobran = resto.length ? `<span class="circulo-orden circulo-resto" aria-hidden="true">+${resto.length}</span>` : ''
  return `<span class="marca-ordenes"><span class="solo-lectores">${escaparHtml(textoMarcaOrdenes(ordenes))}</span>${circulos.join('')}${sobran}</span>`
}
