import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import '../estilos-iconos-mapa.css'
import { COLOR_SIN_TRABAJOS, colorDelResumen, radioDelResumen } from '../utils/mapa'
import {
  centroDelPoligono, colorSeguro, escaparHtml, esPunto, htmlMarcaOrdenes, marcasDelLugar, puntoMedioDeLinea, seVenIconos, tamanoMarca,
} from '../utils/iconosMapa'
import { contarTrabajos } from '../utils/listaLugares'
import { datosDeAntiguedad, datosDelEstado, puntoDe } from '../utils/luminarias'
import { ANCLA_POSTE, ANCLA_PUNTO, TAMANO_POSTE, TAMANO_PUNTO, htmlPoste, htmlPunto, seVenPostes } from '../utils/poste'
import { CENTRO_PUEBLO, ZONA_PUEBLO } from '../utils/zona'
import DefinicionesPoste from './DefinicionesPoste'

// RNF10: el mapa lo da un servicio externo. Se usa OpenStreetMap con Leaflet: es gratuito y no pide clave.
// Los mosaicos públicos de OSM son para un uso moderado: si el uso crece, hay que pasar a un proveedor propio.
const URL_MOSAICOS = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATRIBUCION = '&copy; Colaboradores de <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
// Solo se usa si todavía no hay lugares para encuadrar: la plaza principal de Estación General Paz.
// Leaflet pide [latitud, longitud] (al revés que GeoJSON, que guarda [longitud, latitud]).
const CENTRO_POR_DEFECTO = [CENTRO_PUEBLO.latitud, CENTRO_PUEBLO.longitud]
// La zona del pueblo (utils/zona.js): el mapa no deja moverse fuera de ella.
const LIMITES_PUEBLO = [[ZONA_PUEBLO.sur, ZONA_PUEBLO.oeste], [ZONA_PUEBLO.norte, ZONA_PUEBLO.este]]

// La etiqueta que aparece arriba de cada lugar ("Plaza principal · 2 trabajos abiertos").
// Se arma con textContent (nunca con HTML): los nombres los escriben usuarios.
// Los detalles del lugar no van en un globo sobre el mapa: se ven en la ficha, al costado.
function crearEtiqueta(resumen) {
  const texto = document.createElement('span')
  texto.textContent = `${resumen.lugar.nombre} · ${contarTrabajos(resumen.ordenes.length)}`
  return texto
}

// Pestaña Luminarias: "Luminaria San Martín · Apagada"
// "Luminaria Colón y Mitre · Funciona · Vieja" (las a futuro no llevan nueva/vieja)
function crearEtiquetaLuminaria(resumen, estado, antiguedad) {
  const texto = document.createElement('span')
  texto.textContent = [resumen.lugar.nombre, datosDelEstado(estado)?.nombre, datosDeAntiguedad(antiguedad)?.nombre]
    .filter(Boolean).join(' · ')
  return texto
}

// Pestaña Luminarias: de lejos un puntito (no se tapan entre sí) y de cerca el poste 3D (utils/poste.js).
// La etiqueta va arriba del dibujo: más alto en el poste que en el puntito.
function iconoLuminaria(estado, antiguedad, conPoste) {
  return conPoste
    ? L.divIcon({ className: 'marca-poste', html: htmlPoste(estado, antiguedad), iconSize: TAMANO_POSTE, iconAnchor: ANCLA_POSTE })
    : L.divIcon({ className: 'marca-punto', html: htmlPunto(estado, antiguedad), iconSize: TAMANO_PUNTO, iconAnchor: ANCLA_PUNTO })
}
const DESPLAZAMIENTO_ETIQUETA = { poste: [0, -40], punto: [0, -6] }

// Número de tarea (mapa del capataz): círculo de 30 px que queda 28 px arriba del punto del lugar,
// para no tapar el círculo del lugar ni los íconos de las OT (medidas de .numero-tarea en estilos-iconos-mapa.css)
const TAMANO_NUMERO = [30, 30]
const ANCLA_NUMERO = [15, 43]
const DESPLAZAMIENTO_ETIQUETA_NUMERO = [0, -45]

// Dónde va el número de un lugar: [latitud, longitud] (Leaflet), o null si la geometría no sirve.
// Punto: el punto; polígono: su centro; calle: el medio de la línea.
function posicionDelNumero(geometria) {
  let punto = null
  if (geometria?.type === 'Point') punto = esPunto(geometria.coordinates) ? geometria.coordinates : null
  else if (geometria?.type === 'Polygon') punto = centroDelPoligono(geometria)
  else if (esLinea(geometria)) punto = puntoMedioDeLinea(geometria)
  return punto ? [punto[1], punto[0]] : null
}

// Calles: se dibujan como en un mapa de rutas, con un borde blanco debajo y la línea de color encima.
// Así se distinguen de los bordes de los espacios verdes y se ven sobre cualquier fondo.
// El borde también agranda la zona que se puede tocar con el dedo.
const ANCHO_CALLE = { conTrabajos: 7, sinTrabajos: 4 }
const BORDE_CALLE = 4

function esLinea(geometria) {
  return geometria?.type === 'LineString' || geometria?.type === 'MultiLineString'
}

// Una calle con borde blanco: dos líneas (borde y color)
function lineaConBorde(posiciones, color, ancho, opacidad) {
  return [
    L.polyline(posiciones, { color: 'var(--borde-calle)', weight: ancho + BORDE_CALLE, opacity: 0.95 * opacidad, lineCap: 'round', lineJoin: 'round' }),
    L.polyline(posiciones, { color, weight: ancho, opacity: opacidad, lineCap: 'round', lineJoin: 'round' }),
  ]
}

// Una capa por lugar. Las calles son un grupo de líneas (borde y color); el resto, una capa GeoJSON.
// atenuada: mientras se marca el tramo de otra calle, el resto del mapa queda clarito (no distrae).
// Calles con trabajos: se dibuja el TRAMO de cada OT abierta (resumen.tramos, ver utils/calles.js → conTramos),
// cada uno con el color de su OT y el más urgente arriba. conCalleDeFondo (pestaña Calles): debajo va la calle
// entera en gris; en "Todo el pueblo" solo se ven los tramos.
function crearCapaLugar(resumen, modoColor, atenuada = false, conCalleDeFondo = false) {
  const color = colorDelResumen(resumen, modoColor)
  const factor = atenuada ? 0.3 : 1
  const sinTrabajos = !resumen.principal
  const geometria = resumen.lugar.ubicacion
  if (esLinea(geometria)) {
    // MultiLineString: una calle cortada en varios tramos (así vienen algunas de OpenStreetMap)
    const posiciones = L.GeoJSON.coordsToLatLngs(geometria.coordinates, geometria.type === 'MultiLineString' ? 1 : 0)
    if (resumen.tramos?.length) {
      const capas = conCalleDeFondo ? lineaConBorde(posiciones, COLOR_SIN_TRABAJOS, ANCHO_CALLE.sinTrabajos, 0.8 * factor) : []
      for (const tramo of [...resumen.tramos].reverse()) {
        const posicionesTramo = tramo.geometria ? L.GeoJSON.coordsToLatLngs(tramo.geometria.coordinates, 0) : posiciones
        capas.push(...lineaConBorde(posicionesTramo, colorDelResumen({ principal: tramo.orden }, modoColor), ANCHO_CALLE.conTrabajos, factor))
      }
      return L.featureGroup(capas)
    }
    const ancho = sinTrabajos ? ANCHO_CALLE.sinTrabajos : ANCHO_CALLE.conTrabajos
    return L.featureGroup([
      L.polyline(posiciones, { color: 'var(--borde-calle)', weight: ancho + BORDE_CALLE, opacity: 0.95 * factor, lineCap: 'round', lineJoin: 'round' }),
      L.polyline(posiciones, { color, weight: ancho, opacity: (sinTrabajos ? 0.8 : 1) * factor, lineCap: 'round', lineJoin: 'round' }),
    ])
  }
  return L.geoJSON({ type: 'Feature', properties: {}, geometry: geometria }, {
    // Puntos (luminarias): círculo. El tamaño crece con la prioridad.
    pointToLayer: (_, posicion) => L.circleMarker(posicion, {
      radius: radioDelResumen(resumen), color: '#FFFFFF', weight: 2, opacity: factor, fillColor: color, fillOpacity: (sinTrabajos ? 0.7 : 1) * factor,
    }),
    // Polígonos (lugares con área: plazas, espacios verdes)
    style: () => ({ color, weight: sinTrabajos ? 3 : 6, opacity: (sinTrabajos ? 0.7 : 0.95) * factor, fillColor: color, fillOpacity: 0.35 * factor }),
  })
}

// Marcar el tramo de una OT: colores fijos del dibujo (la calle elegida, las esquinas y el tramo en naranja)
const COLOR_CALLE_ELEGIDA = '#086C80'
const COLOR_TRAMO = '#EA6A25'
const ANCHO_FRANJA_TOQUE = 36 // franja invisible sobre la calle: más fácil de tocar con el dedo
const ZOOM_MINIMO_TRAMO = 16 // más lejos, las esquinas se amontonan y es difícil tocar donde se quiere

// Etiqueta con el nombre de la calle que cruza (textContent: los nombres los escriben usuarios)
function crearEtiquetaEsquina(texto) {
  const etiqueta = document.createElement('span')
  etiqueta.textContent = texto
  return etiqueta
}

// Todo lo que se dibuja mientras se marca el tramo, encima de los lugares.
function dibujarTramo(grupoTramo, { calle, cruces, toques, vistaPrevia }) {
  const posiciones = L.GeoJSON.coordsToLatLngs(calle.ubicacion.coordinates, 0)
  L.polyline(posiciones, { color: '#000000', weight: ANCHO_FRANJA_TOQUE, opacity: 0.001, className: 'franja-tramo' }).addTo(grupoTramo)
  L.polyline(posiciones, { color: '#FFFFFF', weight: 12, opacity: 1, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(grupoTramo)
  L.polyline(posiciones, { color: COLOR_CALLE_ELEGIDA, weight: 7, opacity: 1, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(grupoTramo)
  if (vistaPrevia) {
    const tramo = L.GeoJSON.coordsToLatLngs(vistaPrevia.coordinates, 0)
    L.polyline(tramo, { color: '#FFFFFF', weight: 15, opacity: 1, lineCap: 'round', interactive: false }).addTo(grupoTramo)
    L.polyline(tramo, { color: COLOR_TRAMO, weight: 10, opacity: 1, lineCap: 'round', interactive: false }).addTo(grupoTramo)
  }
  for (const cruce of cruces) {
    L.circleMarker([cruce.punto[1], cruce.punto[0]], {
      radius: 5, color: COLOR_CALLE_ELEGIDA, weight: 2, fillColor: '#FFFFFF', fillOpacity: 1, interactive: false,
    }).bindTooltip(crearEtiquetaEsquina(cruce.calle.nombre), {
      permanent: true, direction: 'top', offset: [0, -6], className: 'etiqueta-esquina',
    }).addTo(grupoTramo)
  }
  toques.forEach((toque, indice) => {
    if (!toque.punto) return
    L.circleMarker([toque.punto[1], toque.punto[0]], {
      radius: 9, color: '#FFFFFF', weight: 3, fillColor: COLOR_TRAMO, fillOpacity: 1, interactive: false,
    }).bindTooltip(crearEtiquetaEsquina(indice === 0 ? 'Desde' : 'Hasta'), {
      permanent: true, direction: 'right', offset: [10, 0], className: 'etiqueta-toque',
    }).addTo(grupoTramo)
  })
}

const ETIQUETAS_MAPA = {
  todo: 'Mapa de lugares y trabajos abiertos. La lista que está junto al mapa tiene los mismos datos en texto.',
  luminarias: 'Mapa de luminarias y su estado. El panel que está junto al mapa tiene los mismos datos en texto.',
  calles: 'Mapa de calles y sus trabajos abiertos. La lista que está junto al mapa tiene los mismos datos en texto.',
}

// Props:
// - resumenes: lo que se dibuja, un elemento por lugar (ver agruparPorLugar en utils/mapa.js)
// - modoColor: 'prioridad' o 'estado'
// - limites: { sur, oeste, norte, este } para encuadrar el mapa cuando cambian (o null)
// - seleccion: { lugarId, vez } → centra el mapa en ese lugar y muestra su etiqueta (vez cambia aunque se repita el lugar)
// - onSeleccionar(lugarId): se tocó un lugar en el mapa
// - onLimites(zona): el mapa se movió; zona = { sur, oeste, norte, este } de lo que se ve
// Para agregar un lugar nuevo tocando el mapa:
// - agregando: true mientras se está eligiendo dónde va (el cursor cambia y tocar un lugar no abre su ficha)
// - puntosNuevo: coordenadas de la geometría temporal que se está dibujando
// - onElegirPunto(punto): se tocó el mapa o se soltó el pin después de arrastrarlo
// - hojaAbajo: (celular) ref de la hoja del formulario que sube desde abajo y tapa parte del mapa
// Pestaña Luminarias:
// - pestana: 'todo' (todos los lugares, como siempre), 'luminarias' (solo las luminarias, dibujadas como postes)
//   o 'calles' (la página pasa en "resumenes" solo las calles; se dibujan igual que en "Todo el pueblo")
// - luminarias: [{ resumen, estado, antiguedad }] (utils/luminarias.js → luminariasConEstado), ya sin las ocultas
//   (estados y nuevas/viejas destildados en la leyenda)
// - noche: modo noche (solo en la pestaña Luminarias): mapa oscuro y halo de luz en las que funcionan
// Marcar el tramo de una OT en una calle (ver components/ElegirTramo.jsx):
// - tramo: null o { calle, cruces, modo, toques: [{ distancia, punto }], vistaPrevia } (vistaPrevia = LineString o null).
//   Mientras hay tramo: la calle se resalta, el resto se atenúa, las esquinas llevan su nombre y tocar
//   un lugar no abre su ficha.
// - onTocarTramo(punto): se tocó el mapa; punto = [longitud, latitud] (la página decide si cae sobre la calle)
// Mapa del capataz (celular):
// - numeros: Map(String(lugarId) → número de tarea), de utils/tareas.js → numerosPorLugar. Si viene, cada lugar con número
//   lleva un círculo con ese número arriba del punto (capa aparte). Sin esta prop, no se dibuja nada.
// Las marcas del mapa no se pueden recorrer con el teclado: la lista que acompaña al mapa tiene los mismos datos.
function MapaLugares({
  resumenes, modoColor, limites, seleccion, onSeleccionar, onLimites, agregando = false, tipoNuevo = 'LUMINARIA', puntosNuevo = [], onElegirPunto, hojaAbajo = null,
  pestana = 'todo', luminarias = [], noche = false, tramo = null, onTocarTramo, numeros = null,
}) {
  const contenedor = useRef(null)
  const mapa = useRef(null)
  const grupo = useRef(null)
  const capasPorLugar = useRef(new Map())
  const avisos = useRef({})
  const pinNuevo = useRef(null)
  const dibujoNuevo = useRef(null)
  const grupoTramo = useRef(null)
  const grupoIconos = useRef(null)
  const grupoNumeros = useRef(null)
  const eligiendoTramo = tramo != null
  const calleDelTramo = tramo?.calle ?? null
  const modoDelTramo = tramo?.modo ?? null // al pasar de "¿Dónde es el trabajo?" a marcar, la hoja del celular cambia de alto

  // Los avisos siempre apuntan a las funciones y datos más nuevos de la página.
  useEffect(() => {
    // ocupado: se está agregando un lugar o marcando un tramo (tocar un lugar no abre su ficha)
    avisos.current = { onSeleccionar, onLimites, onElegirPunto, agregando, onTocarTramo, eligiendoTramo: Boolean(tramo),
      ocupado: agregando || Boolean(tramo) }
  })

  // Crear el mapa una sola vez.
  useEffect(() => {
    const capas = capasPorLugar.current
    // maxBounds + maxBoundsViscosity 1: si se arrastra el mapa fuera del pueblo, vuelve ("rebota").
    const instancia = L.map(contenedor.current, {
      center: CENTRO_POR_DEFECTO, zoom: 14, maxBounds: LIMITES_PUEBLO, maxBoundsViscosity: 1,
    })
    // Zoom mínimo: el que muestra la zona entera en el tamaño actual del mapa (no deja alejarse más).
    // Se recalcula cuando cambia el tamaño (celular, compu, ficha abierta o cerrada).
    const ajustarZoomMinimo = () => instancia.setMinZoom(instancia.getBoundsZoom(LIMITES_PUEBLO, true))
    ajustarZoomMinimo()
    L.tileLayer(URL_MOSAICOS, { maxZoom: 19, attribution: ATRIBUCION }).addTo(instancia)
    grupo.current = L.layerGroup().addTo(instancia)
    // Íconos de las OT: capa aparte; el efecto de más abajo la agrega o la saca del mapa según el zoom
    grupoIconos.current = L.layerGroup()
    // Números de tarea del capataz: otra capa aparte, siempre visible (no depende del zoom)
    grupoNumeros.current = L.layerGroup().addTo(instancia)
    mapa.current = instancia

    const avisarZona = () => {
      const zona = instancia.getBounds()
      avisos.current.onLimites?.({ sur: zona.getSouth(), oeste: zona.getWest(), norte: zona.getNorth(), este: zona.getEast() })
    }
    instancia.on('moveend', avisarZona)
    avisarZona()

    // Agregar un lugar: tocar el mapa elige el punto (solo mientras se está agregando).
    // Marcar un tramo: tocar el mapa elige el inicio o el fin (la página lo lleva a la calle).
    instancia.on('click', (evento) => {
      if (avisos.current.eligiendoTramo) {
        avisos.current.onTocarTramo?.([evento.latlng.lng, evento.latlng.lat])
        return
      }
      if (!avisos.current.agregando) return
      avisos.current.onElegirPunto?.({ latitud: evento.latlng.lat, longitud: evento.latlng.lng })
    })

    // Si la caja del mapa cambia de tamaño (por ejemplo, se abre o se cierra la ficha del lugar al costado),
    // Leaflet tiene que volver a medirla; si no, quedan franjas grises sin mosaicos.
    const observador = new ResizeObserver(() => {
      instancia.invalidateSize()
      ajustarZoomMinimo()
    })
    observador.observe(contenedor.current)

    return () => {
      observador.disconnect()
      instancia.remove()
      mapa.current = null
      grupo.current = null
      grupoTramo.current = null
      grupoIconos.current = null
      grupoNumeros.current = null
      pinNuevo.current = null
      dibujoNuevo.current = null
      capas.clear()
    }
  }, [])

  // Dibujar los lugares cada vez que cambian los datos, el criterio de color o la pestaña.
  useEffect(() => {
    if (!grupo.current) return
    grupo.current.clearLayers()
    capasPorLugar.current.clear()

    // Pestaña Luminarias: una marca por luminaria. De lejos, un puntito del color del estado; de cerca (zoom 17),
    // el poste (base de color, lámpara prendida o apagada, insignia). El nombre va en la etiqueta (textContent).
    if (pestana === 'luminarias') {
      const instancia = mapa.current
      let conPoste = seVenPostes(instancia.getZoom())
      const marcas = []
      for (const { resumen, estado, antiguedad } of luminarias) {
        const punto = puntoDe(resumen.lugar.ubicacion)
        if (!punto) continue
        // keyboard: false, como el resto de las marcas: la lista de la izquierda tiene los mismos datos
        const capa = L.marker([punto[1], punto[0]], { icon: iconoLuminaria(estado, antiguedad, conPoste), keyboard: false, riseOnHover: true })
        capa.bindTooltip(crearEtiquetaLuminaria(resumen, estado, antiguedad),
          { direction: 'top', offset: DESPLAZAMIENTO_ETIQUETA[conPoste ? 'poste' : 'punto'], className: 'etiqueta-lugar' })
        capa.on('click', () => {
          if (!avisos.current.ocupado) avisos.current.onSeleccionar?.(resumen.lugar.id)
        })
        capa.addTo(grupo.current)
        capasPorLugar.current.set(resumen.lugar.id, capa)
        marcas.push({ capa, estado, antiguedad })
      }
      // Al acercar o alejar: si se cruzó el zoom 17, se cambian los dibujos (y la altura de las etiquetas).
      const alCambiarZoom = () => {
        const ahora = seVenPostes(instancia.getZoom())
        if (ahora === conPoste) return
        conPoste = ahora
        for (const { capa, estado, antiguedad } of marcas) {
          capa.setIcon(iconoLuminaria(estado, antiguedad, conPoste))
          const etiqueta = capa.getTooltip()
          etiqueta.options.offset = L.point(DESPLAZAMIENTO_ETIQUETA[conPoste ? 'poste' : 'punto'])
          if (capa.isTooltipOpen()) etiqueta.update()
        }
      }
      instancia.on('zoomend', alCambiarZoom)
      return () => instancia.off('zoomend', alCambiarZoom)
    }

    for (const resumen of resumenes) {
      const capa = crearCapaLugar(resumen, modoColor, calleDelTramo != null && resumen.lugar.id !== calleDelTramo.id, pestana === 'calles')
      capa.bindTooltip(crearEtiqueta(resumen), { direction: 'top', offset: [0, -8], className: 'etiqueta-lugar' })
      // Mientras se agrega un lugar (o se marca un tramo), tocar uno existente no abre su ficha:
      // el toque sigue al mapa y pone el pin (o el inicio / fin del tramo) ahí.
      capa.on('click', () => {
        if (!avisos.current.ocupado) avisos.current.onSeleccionar?.(resumen.lugar.id)
      })
      capa.addTo(grupo.current)
      capasPorLugar.current.set(resumen.lugar.id, capa)
    }
  }, [resumenes, modoColor, pestana, luminarias, calleDelTramo])

  // Íconos de las OT (un círculo por tipo de trabajo, ver utils/iconosMapa.js): una capa aparte encima de los lugares.
  // Solo de cerca (zoom 16) y en las pestañas Todo y Calles. Tocar un ícono es tocar el lugar: mismo tooltip, mismo click.
  useEffect(() => {
    const instancia = mapa.current
    const capaIconos = grupoIconos.current
    if (!instancia || !capaIconos) return
    capaIconos.clearLayers()

    // Mientras se agrega un lugar o se marca un tramo no hay íconos: en Leaflet un click sobre un marker no llega
    // al mapa, y el ícono se tragaría el toque que elige el punto (el de un lugar sí llega, ver "ocupado").
    const conIconos = (pestana === 'todo' || pestana === 'calles') && !agregando && !eligiendoTramo
    if (conIconos) {
      for (const resumen of resumenes) {
        for (const marca of marcasDelLugar(resumen)) {
          const [ancho, alto] = tamanoMarca(marca.ordenes)
          const icono = L.divIcon({
            className: 'marca-ordenes-mapa', html: htmlMarcaOrdenes(marca.ordenes, modoColor), iconSize: [ancho, alto], iconAnchor: [ancho / 2, alto / 2],
          })
          const capa = L.marker(marca.punto, { icon: icono, keyboard: true, riseOnHover: true })
          // Un elemento nuevo por marca: un nodo del DOM no puede estar en dos tooltips. El offset sube la etiqueta
          // por encima del círculo (el punto de la marca es su centro).
          capa.bindTooltip(crearEtiqueta(resumen), { direction: 'top', offset: [0, -18], className: 'etiqueta-lugar' })
          capa.on('click', () => {
            if (!avisos.current.ocupado) avisos.current.onSeleccionar?.(resumen.lugar.id)
          })
          capa.addTo(capaIconos)
        }
      }
    }

    // Se agrega o se saca la capa entera según el zoom (el handler de zoomend de las luminarias no se toca)
    const actualizarIconos = () => {
      if (conIconos && seVenIconos(instancia.getZoom())) capaIconos.addTo(instancia)
      else capaIconos.remove()
    }
    actualizarIconos()
    instancia.on('zoomend', actualizarIconos)
    return () => {
      instancia.off('zoomend', actualizarIconos)
      capaIconos.clearLayers()
      capaIconos.remove()
    }
  }, [resumenes, modoColor, pestana, agregando, eligiendoTramo])

  // Números de las tareas del capataz (prop "numeros"): una capa aparte, con un círculo numerado por lugar.
  // Tocar el número es tocar el lugar: mismo tooltip, mismo click. No se dibuja en Luminarias ni mientras se agrega o se marca un tramo.
  useEffect(() => {
    const capaNumeros = grupoNumeros.current
    if (!capaNumeros) return
    capaNumeros.clearLayers()
    if (!numeros || numeros.size === 0 || pestana === 'luminarias' || agregando || eligiendoTramo) return

    for (const resumen of resumenes) {
      const numero = numeros.get(String(resumen.lugar.id))
      const posicion = posicionDelNumero(resumen.lugar.ubicacion)
      if (numero == null || !posicion) continue
      const n = Number(numero)
      const color = colorSeguro(colorDelResumen(resumen, modoColor))
      // El HTML solo lleva el número, un color validado y el nombre escapado; el texto es para lectores de pantalla
      const html = `<span class="numero-tarea" style="border-color:${color}" aria-hidden="true">${n}</span>`
        + `<span class="solo-lectores">Tarea ${n}: ${escaparHtml(resumen.lugar.nombre)}</span>`
      const icono = L.divIcon({ className: 'marca-numero-tarea', html, iconSize: TAMANO_NUMERO, iconAnchor: ANCLA_NUMERO })
      const capa = L.marker(posicion, { icon: icono, keyboard: true, riseOnHover: true, zIndexOffset: 1000 })
      capa.bindTooltip(crearEtiqueta(resumen), { direction: 'top', offset: DESPLAZAMIENTO_ETIQUETA_NUMERO, className: 'etiqueta-lugar' })
      capa.on('click', () => {
        if (!avisos.current.ocupado) avisos.current.onSeleccionar?.(resumen.lugar.id)
      })
      capa.addTo(capaNumeros)
    }
    return () => capaNumeros.clearLayers()
  }, [resumenes, modoColor, pestana, agregando, eligiendoTramo, numeros])

  // Marcar el tramo: la calle resaltada, sus esquinas, los toques y la vista previa en naranja.
  useEffect(() => {
    if (!mapa.current) return
    grupoTramo.current?.remove()
    grupoTramo.current = null
    if (!tramo) return
    grupoTramo.current = L.layerGroup().addTo(mapa.current)
    dibujarTramo(grupoTramo.current, tramo)
  }, [tramo])

  // Al empezar a marcar el tramo, el mapa encuadra la calle (en el celular, por encima de la hoja de abajo).
  // Si una calle larga no entra de cerca (celular), queda en un zoom cómodo para tocar y se arrastra para recorrerla.
  useEffect(() => {
    const instancia = mapa.current
    if (!instancia || !calleDelTramo) return
    const caja = L.latLngBounds(L.GeoJSON.coordsToLatLngs(calleDelTramo.ubicacion.coordinates, 0))
    function encuadrar() {
      const arriba = 70 // las pestañas del mapa
      const abajo = (hojaAbajo?.current?.offsetHeight ?? 0) + 30
      instancia.invalidateSize({ pan: false })
      const zoomQueEntra = instancia.getBoundsZoom(caja, false, L.point(80, arriba + abajo))
      const zoom = Math.min(18, Math.max(zoomQueEntra, ZOOM_MINIMO_TRAMO))
      instancia.setView(caja.getCenter(), zoom, { animate: false })
      // el centro de la calle queda en el medio de lo que se ve (entre las pestañas y la hoja de abajo)
      instancia.panBy([0, (abajo - arriba) / 2], { animate: false })
    }
    // Si el mapa todavía se está moviendo hacia la calle (se la eligió recién en la lista), se espera a que termine:
    // si no, al terminar ese zoom Leaflet vuelve a la vista de antes y la calle queda debajo de la hoja del celular.
    // (_animatingZoom es interno de Leaflet: no hay otra forma de saber si hay un zoom animado en curso.)
    instancia.stop()
    if (instancia._animatingZoom) {
      instancia.once('zoomend', encuadrar)
      return () => instancia.off('zoomend', encuadrar)
    }
    encuadrar()
  }, [calleDelTramo, modoDelTramo, hojaAbajo])

  // Encuadrar todos los lugares cuando llegan (o cambian).
  useEffect(() => {
    if (!mapa.current || !limites) return
    mapa.current.fitBounds([[limites.sur, limites.oeste], [limites.norte, limites.este]],
      { padding: [32, 32], maxZoom: 17, animate: false })
  }, [limites])

  // Ir a un lugar elegido desde la lista.
  useEffect(() => {
    if (!seleccion || !mapa.current) return
    const capa = capasPorLugar.current.get(seleccion.lugarId)
    if (!capa) return
    // Al elegir un lugar puede abrirse la ficha al costado y el mapa queda más angosto:
    // se mide antes de centrar, así el lugar queda en el medio de lo que se ve.
    mapa.current.invalidateSize({ pan: false })
    const animar = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // Un poste (marker) tiene un punto; los demás lugares, una caja.
    const zona = capa.getBounds ? capa.getBounds() : L.latLngBounds(capa.getLatLng(), capa.getLatLng())
    if (zona.getSouthWest().equals(zona.getNorthEast())) {
      mapa.current.setView(zona.getCenter(), Math.max(mapa.current.getZoom(), 17), { animate: animar })
    } else {
      mapa.current.fitBounds(zona, { maxZoom: 18, padding: [40, 40], animate: animar })
    }
    capa.openTooltip()
  }, [seleccion])

  // Vista previa de la geometría nueva: pin, línea o área dibujada con toques.
  useEffect(() => {
    if (!mapa.current) return
    pinNuevo.current?.remove()
    pinNuevo.current = null
    dibujoNuevo.current?.remove()
    dibujoNuevo.current = null
    if (!puntosNuevo.length) return

    if (tipoNuevo === 'LUMINARIA') {
      const punto = puntosNuevo[0]
      const posicion = [punto.latitud, punto.longitud]
      // El dibujo del pin es fijo (no lleva datos de usuarios), por eso puede ir como HTML.
      const icono = L.divIcon({ className: 'pin-nuevo', html: '<span></span>', iconSize: [30, 30], iconAnchor: [15, 30] })
      pinNuevo.current = L.marker(posicion, { icon: icono, draggable: true, title: 'Lugar nuevo: arrastralo para ajustar', alt: 'Lugar nuevo' })
        .on('dragend', () => {
          const { lat, lng } = pinNuevo.current.getLatLng()
          avisos.current.onElegirPunto?.({ latitud: lat, longitud: lng })
        })
        .addTo(mapa.current)
      const altoTapado = hojaAbajo?.current?.offsetHeight ?? 0
      if (altoTapado > 0) mapa.current.panInside(posicion, { paddingTopLeft: [0, 40], paddingBottomRight: [0, altoTapado + 16] })
      return
    }

    const grupoDibujo = L.layerGroup().addTo(mapa.current)
    dibujoNuevo.current = grupoDibujo
    const posiciones = puntosNuevo.map((punto) => [punto.latitud, punto.longitud])
    posiciones.forEach((posicion) => L.circleMarker(posicion, {
      radius: 5, color: '#FFFFFF', weight: 2, fillColor: '#EA6A25', fillOpacity: 1, interactive: false,
    }).addTo(grupoDibujo))
    if (tipoNuevo === 'CALLE' && posiciones.length >= 2) {
      L.polyline(posiciones, { color: '#EA6A25', weight: 5, opacity: 0.9, interactive: false }).addTo(grupoDibujo)
    }
    if (tipoNuevo === 'ESPACIO_VERDE' && posiciones.length >= 2) {
      L.polygon(posiciones, { color: '#EA6A25', weight: 3, fillColor: '#EA6A25', fillOpacity: 0.2, interactive: false }).addTo(grupoDibujo)
    }
  }, [tipoNuevo, puntosNuevo, hojaAbajo])

  // Mientras se agrega un lugar, el cursor es una cruz. Se usa classList (y no className) porque
  // Leaflet le agrega sus propias clases a este mismo div y React las borraría al cambiar className.
  useEffect(() => {
    contenedor.current?.classList.toggle('mapa-agregando', agregando || Boolean(calleDelTramo))
  }, [agregando, calleDelTramo])

  // Modo noche: el oscurecido de los mosaicos y los halos son puro CSS (estilos-luminarias.css), sin pedir otro mapa.
  useEffect(() => {
    contenedor.current?.classList.toggle('mapa-noche', noche && pestana === 'luminarias')
  }, [noche, pestana])

  return (
    <>
      <DefinicionesPoste />
      <div id="mapa-lugares" ref={contenedor} className="mapa" role="region"
        aria-label={ETIQUETAS_MAPA[pestana] ?? ETIQUETAS_MAPA.todo} />
    </>
  )
}

export default MapaLugares
