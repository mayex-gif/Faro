// Íconos de las OT en el mapa: qué círculos se muestran y dónde van.
// Son funciones puras (sin Leaflet ni pantalla): reciben los resúmenes de utils/mapa.js (agruparPorLugar,
// y conTramos en las calles) y devuelven datos simples, así se pueden probar con "npm test".
import { TIPOS_TRABAJO } from './ordenesTrabajo.js'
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

function esPunto(c) {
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
 * - Luminarias, puntos y geometrías raras: sin marcas (las luminarias ya tienen su poste).
 */
export function marcasDelLugar(resumen) {
  const lugar = resumen?.lugar
  const ordenes = resumen?.ordenes
  if (!lugar || lugar.tipo === 'LUMINARIA' || !Array.isArray(ordenes) || ordenes.length === 0) return []

  const geometria = lugar.ubicacion
  if (geometria?.type === 'Polygon') {
    return armarMarcas([{ clave: `${lugar.id}-todo`, punto: centroDelPoligono(geometria), ordenes }])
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
