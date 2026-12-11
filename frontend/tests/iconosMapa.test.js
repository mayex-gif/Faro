import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MAXIMO_CIRCULOS, ZOOM_ICONOS_ORDENES, centroDelPoligono, colorSeguro, escaparHtml, gruposPorTipo, htmlMarcaOrdenes, marcasDelLugar,
  puntoMedioDeLinea, seVenIconos, tamanoMarca, textoMarcaOrdenes,
} from '../src/utils/iconosMapa.js'
import { COLORES_PRIORIDAD, COLOR_ESTADO_PENDIENTE_MAPA, COLOR_SIN_TRABAJOS, colorEstadoEnMapa } from '../src/utils/mapa.js'
import { aspectoDelTipo } from '../src/utils/historia.js'
import { TRAZOS_ICONOS } from '../src/utils/trazosIconos.js'
import { TIPOS_TRABAJO } from '../src/utils/ordenesTrabajo.js'

// Solo datos en memoria: no se modifica la base.
const orden = (id, tipo) => ({ id, tipo, prioridad: 'MEDIA' })
const cerca = (real, esperado, tolerancia = 1e-9) => {
  assert.ok(Math.abs(real - esperado) <= tolerancia, `${real} no está cerca de ${esperado}`)
}

// Cuadrado de 0.002 grados cerca del pueblo
const CUADRADO = { type: 'Polygon', coordinates: [[[-64.14, -31.4], [-64.138, -31.4], [-64.138, -31.398], [-64.14, -31.398], [-64.14, -31.4]]] }
// Calle recta (misma latitud): el vértice del medio queda mucho más cerca del principio que del final
const CALLE = { type: 'LineString', coordinates: [[-64.14, -31.4], [-64.139, -31.4], [-64.13, -31.4]] }
const TRAMO_A = { type: 'LineString', coordinates: [[-64.14, -31.4], [-64.138, -31.4]] }
const TRAMO_B = { type: 'LineString', coordinates: [[-64.134, -31.4], [-64.13, -31.4]] }

test('todos los íconos de los tipos de trabajo tienen su dibujo', () => {
  for (const tipo of TIPOS_TRABAJO) {
    assert.equal(typeof TRAZOS_ICONOS[tipo.icono], 'string', `falta el trazo "${tipo.icono}"`)
    assert.ok(TRAZOS_ICONOS[tipo.icono].length > 0)
  }
})

test('los íconos se ven desde zoom 16', () => {
  assert.equal(ZOOM_ICONOS_ORDENES, 16)
  assert.equal(seVenIconos(15), false)
  assert.equal(seVenIconos(16), true)
  assert.equal(seVenIconos(17), true)
})

// ---- gruposPorTipo ----

test('una OT es un grupo de uno con ella como principal', () => {
  const o = orden(1, 'PODA')
  assert.deepEqual(gruposPorTipo([o]), { grupos: [{ tipo: 'PODA', cantidad: 1, principal: o }], resto: [] })
})

test('dos OT del mismo tipo son un solo grupo con cantidad 2', () => {
  const { grupos, resto } = gruposPorTipo([orden(1, 'PODA'), orden(2, 'PODA')])
  assert.equal(grupos.length, 1)
  assert.equal(grupos[0].cantidad, 2)
  assert.equal(grupos[0].principal.id, 1)
  assert.deepEqual(resto, [])
})

test('los tipos siguen el orden de urgencia y el principal es la primera OT de cada tipo', () => {
  const { grupos } = gruposPorTipo([orden(1, 'PINTURA'), orden(2, 'PODA'), orden(3, 'PINTURA'), orden(4, 'PODA')])
  assert.deepEqual(grupos.map((g) => [g.tipo, g.cantidad, g.principal.id]), [['PINTURA', 2, 1], ['PODA', 2, 2]])
})

test('con más de 3 tipos, los que sobran van al resto', () => {
  const cuatro = gruposPorTipo([orden(1, 'PODA'), orden(2, 'PINTURA'), orden(3, 'BACHEO'), orden(4, 'LIMPIEZA')])
  assert.equal(MAXIMO_CIRCULOS, 3)
  assert.deepEqual(cuatro.grupos.map((g) => g.tipo), ['PODA', 'PINTURA', 'BACHEO'])
  assert.deepEqual(cuatro.resto.map((g) => g.tipo), ['LIMPIEZA'])

  const cinco = gruposPorTipo([orden(1, 'PODA'), orden(2, 'PINTURA'), orden(3, 'BACHEO'), orden(4, 'LIMPIEZA'), orden(5, 'ALUMBRADO')])
  assert.equal(cinco.grupos.length, 3)
  assert.deepEqual(cinco.resto.map((g) => g.tipo), ['LIMPIEZA', 'ALUMBRADO'])
})

test('un tipo desconocido, null o sin definir se agrupa como Otro junto con el Otro de verdad', () => {
  const { grupos, resto } = gruposPorTipo([orden(1, 'OTRO'), orden(2, 'CUALQUIER_COSA'), orden(3, null), orden(4, undefined)])
  assert.equal(grupos.length, 1)
  assert.equal(grupos[0].tipo, 'OTRO')
  assert.equal(grupos[0].cantidad, 4)
  assert.equal(grupos[0].principal.id, 1)
  assert.deepEqual(resto, [])
})

test('sin OT (o sin lista) no hay grupos', () => {
  assert.deepEqual(gruposPorTipo([]), { grupos: [], resto: [] })
  assert.deepEqual(gruposPorTipo(undefined), { grupos: [], resto: [] })
})

test('agrupar no modifica la lista que recibe', () => {
  const lista = Object.freeze([Object.freeze(orden(1, 'PODA')), Object.freeze(orden(2, 'PODA'))])
  assert.doesNotThrow(() => gruposPorTipo(lista))
  assert.equal(lista.length, 2)
})

// ---- centroDelPoligono ----

test('el centro de un cuadrado es su centro', () => {
  const [lng, lat] = centroDelPoligono(CUADRADO)
  cerca(lng, -64.139)
  cerca(lat, -31.399)
})

test('en un polígono en L el centro es el del área y no el de la caja', () => {
  // L de 2x2 con la esquina de arriba a la derecha cortada: área 3, centroide a 5/6 en cada eje
  const u = 0.001
  const base = [-64.14, -31.4]
  const p = (x, y) => [base[0] + x * u, base[1] + y * u]
  const ele = { type: 'Polygon', coordinates: [[p(0, 0), p(2, 0), p(2, 1), p(1, 1), p(1, 2), p(0, 2), p(0, 0)]] }
  const [lng, lat] = centroDelPoligono(ele)
  cerca(lng, base[0] + (5 / 6) * u)
  cerca(lat, base[1] + (5 / 6) * u)
  // el centro de la caja sería (1, 1) * u: tiene que ser otro punto
  assert.ok(Math.abs(lng - (base[0] + u)) > u / 10)
})

test('un polígono sin área usa el centro de su caja', () => {
  const recta = { type: 'Polygon', coordinates: [[[-64.14, -31.4], [-64.13, -31.4], [-64.12, -31.4], [-64.14, -31.4]]] }
  const [lng, lat] = centroDelPoligono(recta)
  cerca(lng, -64.13)
  cerca(lat, -31.4)
})

test('un polígono inválido no tiene centro', () => {
  assert.equal(centroDelPoligono(null), null)
  assert.equal(centroDelPoligono(undefined), null)
  assert.equal(centroDelPoligono({ type: 'Point', coordinates: [-64.14, -31.4] }), null)
  assert.equal(centroDelPoligono({ type: 'Polygon', coordinates: [] }), null)
  assert.equal(centroDelPoligono({ type: 'Polygon', coordinates: [[[-64.14, -31.4], [-64.13, -31.4]]] }), null)
  assert.equal(centroDelPoligono({ type: 'Polygon', coordinates: [[[-64.14, -31.4], [-64.13, 'x'], [-64.12, -31.4]]] }), null)
})

// ---- puntoMedioDeLinea ----

test('el medio de una línea se mide por largo y no por cantidad de vértices', () => {
  // largos: 0,001 y 0,009 grados → el medio está a 0,005 del principio, no en el vértice del medio
  const [lng, lat] = puntoMedioDeLinea(CALLE)
  cerca(lng, -64.135, 1e-5)
  cerca(lat, -31.4, 1e-5)
  assert.ok(Math.abs(lng - -64.139) > 1e-3)
})

test('el medio de una MultiLineString se mide sobre el largo de todas las partes', () => {
  // partes de 0,002 y 0,008 grados: el medio (0,005) cae a 0,003 del principio de la segunda
  const multi = { type: 'MultiLineString', coordinates: [[[-64.14, -31.4], [-64.138, -31.4]], [[-64.13, -31.4], [-64.122, -31.4]]] }
  const [lng, lat] = puntoMedioDeLinea(multi)
  cerca(lng, -64.127, 1e-5)
  cerca(lat, -31.4, 1e-5)
})

test('sin línea con largo no hay punto medio', () => {
  assert.equal(puntoMedioDeLinea(null), null)
  assert.equal(puntoMedioDeLinea(undefined), null)
  assert.equal(puntoMedioDeLinea({ type: 'Point', coordinates: [-64.14, -31.4] }), null)
  assert.equal(puntoMedioDeLinea({ type: 'LineString', coordinates: [] }), null)
  assert.equal(puntoMedioDeLinea({ type: 'LineString', coordinates: [[-64.14, -31.4]] }), null)
  assert.equal(puntoMedioDeLinea({ type: 'LineString', coordinates: [[-64.14, -31.4], [-64.14, -31.4]] }), null)
  assert.equal(puntoMedioDeLinea({ type: 'MultiLineString', coordinates: [] }), null)
  assert.equal(puntoMedioDeLinea({ type: 'LineString' }), null)
})

// ---- marcasDelLugar ----

const calle = { id: 5, tipo: 'CALLE', ubicacion: CALLE }
const tramo = (o, geometria) => ({ orden: o, geometria, texto: '' })

test('una luminaria no tiene marcas', () => {
  const lugar = { id: 1, tipo: 'LUMINARIA', ubicacion: { type: 'Point', coordinates: [-64.14, -31.4] } }
  assert.deepEqual(marcasDelLugar({ lugar, ordenes: [orden(1, 'ALUMBRADO')] }), [])
})

test('sin OT no hay marcas', () => {
  assert.deepEqual(marcasDelLugar({ lugar: { id: 2, tipo: 'ESPACIO_VERDE', ubicacion: CUADRADO }, ordenes: [] }), [])
})

test('un espacio verde guardado como un punto tiene una marca en ese punto, con todas las OT', () => {
  const lugar = { id: 3, tipo: 'ESPACIO_VERDE', ubicacion: { type: 'Point', coordinates: [-64.14, -31.4] } }
  const marcas = marcasDelLugar({ lugar, ordenes: [orden(1, 'PODA'), orden(2, 'PINTURA')] })
  assert.equal(marcas.length, 1)
  assert.deepEqual(marcas[0].ordenes.map((o) => o.id), [1, 2])
  assert.deepEqual(marcas[0].punto, [-31.4, -64.14]) // [latitud, longitud]
})

test('una calle guardada como un punto tiene una marca en ese punto (ignora resumen.tramos)', () => {
  const lugar = { id: 6, tipo: 'CALLE', ubicacion: { type: 'Point', coordinates: [-64.14, -31.4] } }
  const a = orden(1, 'BACHEO')
  const marcas = marcasDelLugar({ lugar, ordenes: [a], tramos: [tramo(a, TRAMO_A)] })
  assert.equal(marcas.length, 1)
  assert.deepEqual(marcas[0].punto, [-31.4, -64.14])
  assert.deepEqual(marcas[0].ordenes.map((o) => o.id), [1])
})

test('un punto mal formado no tiene marcas y no falla', () => {
  for (const coordinates of [['a', null], [-64.14], [], null, undefined]) {
    const lugar = { id: 7, tipo: 'ESPACIO_VERDE', ubicacion: { type: 'Point', coordinates } }
    assert.deepEqual(marcasDelLugar({ lugar, ordenes: [orden(1, 'PODA')] }), [])
  }
  assert.deepEqual(marcasDelLugar({ lugar: { id: 7, tipo: 'CALLE', ubicacion: { type: 'Point' } }, ordenes: [orden(1, 'PODA')] }), [])
})

test('un espacio verde tiene una marca en el centro, con [latitud, longitud]', () => {
  const lugar = { id: 2, tipo: 'ESPACIO_VERDE', ubicacion: CUADRADO }
  const ordenes = [orden(1, 'PODA'), orden(2, 'PINTURA')]
  const marcas = marcasDelLugar({ lugar, ordenes })
  assert.equal(marcas.length, 1)
  assert.equal(typeof marcas[0].clave, 'string')
  assert.deepEqual(marcas[0].ordenes.map((o) => o.id), [1, 2])
  // Leaflet: primero la latitud (la segunda coordenada de GeoJSON), después la longitud
  cerca(marcas[0].punto[0], -31.399)
  cerca(marcas[0].punto[1], -64.139)
})

test('dos OT en el mismo tramo son una marca en el medio del tramo', () => {
  const a = orden(1, 'BACHEO')
  const b = orden(2, 'LIMPIEZA')
  const marcas = marcasDelLugar({ lugar: calle, ordenes: [a, b], tramos: [tramo(a, TRAMO_A), tramo(b, { ...TRAMO_A })] })
  assert.equal(marcas.length, 1)
  assert.deepEqual(marcas[0].ordenes.map((o) => o.id), [1, 2])
  cerca(marcas[0].punto[0], -31.4, 1e-5)
  cerca(marcas[0].punto[1], -64.139, 1e-5)
})

test('dos OT en tramos distintos son dos marcas, la más urgente primero', () => {
  const a = orden(1, 'BACHEO')
  const b = orden(2, 'LIMPIEZA')
  const marcas = marcasDelLugar({ lugar: calle, ordenes: [a, b], tramos: [tramo(a, TRAMO_B), tramo(b, TRAMO_A)] })
  assert.deepEqual(marcas.map((m) => m.ordenes.map((o) => o.id)), [[1], [2]])
  cerca(marcas[0].punto[1], -64.132, 1e-5)
  cerca(marcas[1].punto[1], -64.139, 1e-5)
  assert.notEqual(marcas[0].clave, marcas[1].clave)
})

test('una OT sin tramo va en el medio de la calle', () => {
  const a = orden(1, 'BACHEO')
  const marcas = marcasDelLugar({ lugar: calle, ordenes: [a], tramos: [tramo(a, null)] })
  assert.equal(marcas.length, 1)
  cerca(marcas[0].punto[0], -31.4, 1e-5)
  cerca(marcas[0].punto[1], -64.135, 1e-5)
})

test('una OT con tramo y otra de toda la calle son dos marcas', () => {
  const a = orden(1, 'BACHEO')
  const b = orden(2, 'LIMPIEZA')
  const marcas = marcasDelLugar({ lugar: calle, ordenes: [a, b], tramos: [tramo(a, TRAMO_A), tramo(b, null)] })
  assert.deepEqual(marcas.map((m) => m.ordenes.map((o) => o.id)), [[1], [2]])
  cerca(marcas[0].punto[1], -64.139, 1e-5)
  cerca(marcas[1].punto[1], -64.135, 1e-5)
})

test('una OT sin su tramo en la lista va en el medio de la calle', () => {
  const a = orden(1, 'BACHEO')
  const b = orden(2, 'LIMPIEZA')
  const marcas = marcasDelLugar({ lugar: calle, ordenes: [a, b], tramos: [tramo(a, TRAMO_A)] })
  assert.deepEqual(marcas.map((m) => m.ordenes.map((o) => o.id)), [[1], [2]])
})

test('una calle sin tramos tiene todas las OT en una marca en el medio de la calle', () => {
  const marcas = marcasDelLugar({ lugar: calle, ordenes: [orden(1, 'BACHEO'), orden(2, 'LIMPIEZA')] })
  assert.equal(marcas.length, 1)
  assert.deepEqual(marcas[0].ordenes.map((o) => o.id), [1, 2])
  cerca(marcas[0].punto[1], -64.135, 1e-5)
})

test('una calle MultiLineString tiene su marca en el medio por largo', () => {
  const multi = { id: 6, tipo: 'CALLE', ubicacion: { type: 'MultiLineString', coordinates: [[[-64.14, -31.4], [-64.138, -31.4]], [[-64.13, -31.4], [-64.122, -31.4]]] } }
  const marcas = marcasDelLugar({ lugar: multi, ordenes: [orden(1, 'BACHEO')] })
  assert.equal(marcas.length, 1)
  cerca(marcas[0].punto[1], -64.127, 1e-5)
})

test('con geometría rota no hay marcas y no falla', () => {
  const rotas = [
    { type: 'Polygon', coordinates: [] },
    { type: 'LineString', coordinates: [[-64.14, -31.4]] },
    { type: 'LineString', coordinates: 'x' },
    { type: 'MultiLineString', coordinates: null },
    { type: 'Polygon' },
    null,
  ]
  for (const ubicacion of rotas) {
    const lugar = { id: 9, tipo: ubicacion?.type === 'Polygon' ? 'ESPACIO_VERDE' : 'CALLE', ubicacion }
    assert.deepEqual(marcasDelLugar({ lugar, ordenes: [orden(1, 'PODA')] }), [])
  }
})

test('un tramo roto se ignora y la OT va al medio de la calle', () => {
  const a = orden(1, 'BACHEO')
  const marcas = marcasDelLugar({ lugar: calle, ordenes: [a], tramos: [tramo(a, { type: 'LineString', coordinates: [[-64.14, -31.4]] })] })
  assert.equal(marcas.length, 1)
  cerca(marcas[0].punto[1], -64.135, 1e-5)
})

test('sin resumen (o con datos faltantes) no hay marcas', () => {
  assert.deepEqual(marcasDelLugar(null), [])
  assert.deepEqual(marcasDelLugar(undefined), [])
  assert.deepEqual(marcasDelLugar({}), [])
  assert.deepEqual(marcasDelLugar({ lugar: calle }), [])
  assert.deepEqual(marcasDelLugar({ lugar: calle, ordenes: null }), [])
})

test('calcular las marcas no modifica el resumen', () => {
  const a = orden(1, 'BACHEO')
  const resumen = Object.freeze({
    lugar: Object.freeze({ ...calle, ubicacion: Object.freeze(CALLE) }),
    ordenes: Object.freeze([Object.freeze(a)]),
    tramos: Object.freeze([Object.freeze(tramo(a, Object.freeze(TRAMO_A)))]),
  })
  assert.doesNotThrow(() => marcasDelLugar(resumen))
  assert.equal(resumen.ordenes.length, 1)
})

// ---- HTML de la marca ----

const ordenP = (id, tipo, prioridad, extra = {}) => ({ id, tipo, prioridad, ...extra })
const HTML_MALO = '"><img src=x onerror=alert(1)>'

test('escaparHtml escapa & < > " y \'', () => {
  assert.equal(escaparHtml('<script>&"\''), '&lt;script&gt;&amp;&quot;&#39;')
  assert.equal(escaparHtml('Plaza'), 'Plaza')
})

test('colorSeguro deja pasar los hexadecimales', () => {
  for (const color of ['#abc', '#AABBCC', '#aabbccdd', '#abcd']) assert.equal(colorSeguro(color), color)
})

test('colorSeguro rechaza todo lo que no sea un hexadecimal', () => {
  for (const color of ['red', '#12', 'url(x)', '#000;background:url(x)', HTML_MALO, null, undefined, 5]) {
    assert.equal(colorSeguro(color), COLOR_SIN_TRABAJOS, String(color))
  }
})

test('textoMarcaOrdenes: una OT dice tipo y prioridad', () => {
  assert.equal(textoMarcaOrdenes([ordenP(1, 'PINTURA', 'MEDIA')]), 'Pintura, prioridad media')
})

test('textoMarcaOrdenes: dos tipos van separados por punto y coma, en orden de urgencia', () => {
  assert.equal(textoMarcaOrdenes([ordenP(1, 'PINTURA', 'ALTA'), ordenP(2, 'PODA', 'BAJA')]), 'Pintura, prioridad alta; Poda, prioridad baja')
})

test('textoMarcaOrdenes: el mismo tipo dos veces dice la cantidad', () => {
  assert.equal(textoMarcaOrdenes([ordenP(1, 'CORTE_DE_PASTO', 'ALTA'), ordenP(2, 'CORTE_DE_PASTO', 'BAJA')]), 'Corte de pasto, 2 órdenes')
})

test('textoMarcaOrdenes: con 5 tipos nombra también los del resto', () => {
  const ordenes = ['PODA', 'PINTURA', 'BACHEO', 'LIMPIEZA', 'ALUMBRADO'].map((tipo, i) => ordenP(i, tipo, 'MEDIA'))
  assert.equal(textoMarcaOrdenes(ordenes), [
    'Poda, prioridad media', 'Pintura, prioridad media', 'Bacheo, prioridad media', 'Limpieza, prioridad media', 'Alumbrado, prioridad media',
  ].join('; '))
})

test('textoMarcaOrdenes: tipo desconocido es "Otro" y prioridad desconocida no se nombra', () => {
  assert.equal(textoMarcaOrdenes([ordenP(1, 'XYZ', 'MEDIA')]), 'Otro, prioridad media')
  assert.equal(textoMarcaOrdenes([ordenP(1, 'PODA', 'RARA')]), 'Poda')
  assert.equal(textoMarcaOrdenes([ordenP(1, 'PODA', undefined)]), 'Poda')
  assert.equal(textoMarcaOrdenes([]), '')
})

test('htmlMarcaOrdenes: cada tipo lleva su trazo y su clase', () => {
  for (const tipo of TIPOS_TRABAJO) {
    const aspecto = aspectoDelTipo(tipo.valor)
    const html = htmlMarcaOrdenes([ordenP(1, tipo.valor, 'MEDIA')], 'prioridad')
    assert.ok(html.includes(`<path d="${TRAZOS_ICONOS[aspecto.icono]}"/>`), tipo.valor)
    assert.ok(html.includes(`class="circulo-orden ${aspecto.clase}"`), tipo.valor)
  }
})

test('htmlMarcaOrdenes: el texto para lectores va escapado', () => {
  const html = htmlMarcaOrdenes([ordenP(1, 'PODA', 'MEDIA')], 'prioridad')
  assert.ok(html.includes('<span class="solo-lectores">Poda, prioridad media</span>'))
  assert.ok(html.includes('aria-hidden="true"'))
})

test('htmlMarcaOrdenes: el borde es el color de la OT más urgente del tipo (por prioridad)', () => {
  const html = htmlMarcaOrdenes([ordenP(1, 'PODA', 'URGENTE'), ordenP(2, 'PODA', 'BAJA'), ordenP(3, 'PINTURA', 'BAJA')], 'prioridad')
  assert.ok(html.includes(`style="border-color:${COLORES_PRIORIDAD.URGENTE}"`))
  assert.ok(html.includes(`style="border-color:${COLORES_PRIORIDAD.BAJA}"`))
})

test('htmlMarcaOrdenes: por estado, el borde es el color del estado y Pendiente usa el del mapa', () => {
  const conColor = htmlMarcaOrdenes([ordenP(1, 'PODA', 'ALTA', { estadoNombre: 'En curso', estadoColor: '#123456' })], 'estado')
  assert.ok(conColor.includes('style="border-color:#123456"'))
  const pendiente = htmlMarcaOrdenes([ordenP(1, 'PODA', 'ALTA', { estadoNombre: 'Pendiente', estadoColor: '#123456' })], 'estado')
  assert.equal(colorEstadoEnMapa({ nombre: 'Pendiente', color: '#123456' }), COLOR_ESTADO_PENDIENTE_MAPA)
  assert.ok(pendiente.includes(`style="border-color:${COLOR_ESTADO_PENDIENTE_MAPA}"`))
})

test('htmlMarcaOrdenes: un color de estado malicioso nunca llega al HTML', () => {
  for (const malo of ['#000;background:url(x)', HTML_MALO]) {
    const html = htmlMarcaOrdenes([ordenP(1, 'PODA', 'ALTA', { estadoNombre: 'Raro', estadoColor: malo })], 'estado')
    assert.ok(!html.includes(malo), malo)
    assert.ok(!html.includes('<img'), malo)
    assert.ok(html.includes(`style="border-color:${COLOR_SIN_TRABAJOS}"`), malo)
  }
})

test('htmlMarcaOrdenes: el numerito solo sale con más de una OT del tipo', () => {
  assert.ok(!htmlMarcaOrdenes([ordenP(1, 'PODA', 'MEDIA')], 'prioridad').includes('numero-circulo'))
  assert.ok(htmlMarcaOrdenes([ordenP(1, 'PODA', 'MEDIA'), ordenP(2, 'PODA', 'MEDIA')], 'prioridad')
    .includes('<span class="numero-circulo">2</span>'))
})

test('htmlMarcaOrdenes: con 5 tipos hay 3 círculos y un "+2", en orden de urgencia', () => {
  const ordenes = ['PODA', 'PINTURA', 'BACHEO', 'LIMPIEZA', 'ALUMBRADO'].map((tipo, i) => ordenP(i, tipo, 'MEDIA'))
  const html = htmlMarcaOrdenes(ordenes, 'prioridad')
  assert.ok(html.includes('<span class="circulo-orden circulo-resto" aria-hidden="true">+2</span>'))
  assert.equal(html.match(/class="circulo-orden tipo-/g).length, 3)
  const clases = [...html.matchAll(/circulo-orden (tipo-\w+)/g)].map((m) => m[1])
  assert.deepEqual(clases, ['poda', 'pintura', 'bacheo'].map((t) => `tipo-${t}`))
})

test('htmlMarcaOrdenes: sin OT no hay nada', () => {
  assert.equal(htmlMarcaOrdenes([], 'prioridad'), '')
  assert.equal(htmlMarcaOrdenes(undefined, 'prioridad'), '')
})

test('tamanoMarca: 30px por círculo y 4px entre ellos', () => {
  assert.deepEqual(tamanoMarca([]), [0, 0])
  assert.deepEqual(tamanoMarca([ordenP(1, 'PODA', 'MEDIA')]), [30, 30])
  assert.deepEqual(tamanoMarca([ordenP(1, 'PODA', 'MEDIA'), ordenP(2, 'PINTURA', 'MEDIA'), ordenP(3, 'BACHEO', 'MEDIA')]), [98, 30])
  const cinco = ['PODA', 'PINTURA', 'BACHEO', 'LIMPIEZA', 'ALUMBRADO'].map((tipo, i) => ordenP(i, tipo, 'MEDIA'))
  assert.deepEqual(tamanoMarca(cinco), [132, 30])
})
