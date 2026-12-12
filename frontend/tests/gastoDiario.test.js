import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MARCA_TARDIA, diaAnterior, diaSiguiente, estadoDelParte, extrasDelCapataz, ordenarPartes, textoDeAjustesDelParte, textoDeTardias, tituloDelParte, hoyEnArgentina, puedeCerrarElDia, puedeIrAlSiguiente, sumaDeExtras, textoDeAjustes, textoDeCierre, textoDelEstado,
  textoDelGastoDeOrden, tituloDelDia, validarGastoExtra,
} from '../src/utils/gastoDiario.js'
import { crearGastoExtra } from '../src/offline/datosCola.js'

const NB = ' '

test('hoyEnArgentina usa el día de Argentina (UTC-3), no el de UTC', () => {
  // 23:30 en Argentina = 02:30 UTC del día siguiente
  assert.equal(hoyEnArgentina(new Date('2026-12-13T02:30:00Z')), '2026-12-12')
  // 00:30 en Argentina = 03:30 UTC del mismo día
  assert.equal(hoyEnArgentina(new Date('2026-12-13T03:30:00Z')), '2026-12-13')
  assert.equal(hoyEnArgentina(new Date('2026-12-13T02:59:59Z')), '2026-12-12')
  assert.equal(hoyEnArgentina(new Date('2026-12-13T03:00:00Z')), '2026-12-13')
})

test('diaAnterior y diaSiguiente cruzan meses, años y febrero bisiesto', () => {
  assert.equal(diaAnterior('2026-12-12'), '2026-12-11')
  assert.equal(diaSiguiente('2026-12-12'), '2026-12-13')
  assert.equal(diaAnterior('2026-03-01'), '2026-02-28')
  assert.equal(diaAnterior('2028-03-01'), '2028-02-29')
  assert.equal(diaSiguiente('2026-12-31'), '2027-01-01')
  assert.equal(diaAnterior('2027-01-01'), '2026-12-31')
  assert.equal(diaSiguiente('2026-01-31'), '2026-02-01')
  assert.equal(diaAnterior('fecha rota'), null)
  assert.equal(diaSiguiente('2026-02-30'), null)
})

test('no se navega al futuro', () => {
  assert.equal(puedeIrAlSiguiente('2026-12-11', '2026-12-12'), true)
  assert.equal(puedeIrAlSiguiente('2026-12-12', '2026-12-12'), false)
  assert.equal(puedeIrAlSiguiente('2026-12-13', '2026-12-12'), false)
  assert.equal(puedeIrAlSiguiente('2026-12-31', '2027-01-01'), true)
})

test('tituloDelDia: día de la semana con mayúscula y "Hoy · " si es hoy', () => {
  assert.equal(tituloDelDia('2026-12-12', '2026-12-13'), 'Sábado 12/12')
  assert.equal(tituloDelDia('2026-12-11', '2026-12-13'), 'Viernes 11/12')
  assert.equal(tituloDelDia('2026-12-13', '2026-12-13'), 'Hoy · Domingo 13/12')
  assert.equal(tituloDelDia('2027-01-05', '2027-01-06'), 'Martes 05/01')
  assert.equal(tituloDelDia('2026-12-14', '2026-12-20'), 'Lunes 14/12')
  assert.equal(tituloDelDia('nada', '2026-12-12'), '')
})

test('textoDelEstado: abierto, cerrado a mano, automático y día pasado sin movimiento', () => {
  const abierto = { fecha: '2026-12-12', cerrado: false, ordenes: [{ id: 1 }], extras: [] }
  assert.equal(textoDelEstado(abierto, '2026-12-12'), 'Abierto')
  assert.equal(textoDelEstado({ cerrado: true, forma: 'AUTOMATICO', cerradoEn: '2026-12-12T00:00:00' }, '2026-12-12'), 'Cerrado a las 00:00 (automático)')
  assert.equal(
    textoDelEstado({ cerrado: true, forma: 'MANUAL', cerradoPor: 'Carlos Pérez', cerradoEn: '2026-12-11T18:40:12.345' }, '2026-12-12'),
    'Cerrado por Carlos Pérez a las 18:40')
  assert.equal(textoDelEstado({ cerrado: true, forma: 'MANUAL', cerradoEn: '2026-12-11T18:40:00' }), 'Cerrado a las 18:40')
  const vacioPasado = { fecha: '2026-12-10', cerrado: false, ordenes: [], extras: [] }
  assert.equal(textoDelEstado(vacioPasado, '2026-12-12'), 'Sin gastos')
  // hoy sin movimiento sigue abierto; un día pasado con movimiento y sin cierre también
  assert.equal(textoDelEstado({ ...vacioPasado, fecha: '2026-12-12' }, '2026-12-12'), 'Abierto')
  assert.equal(textoDelEstado({ ...vacioPasado, extras: [{ id: 1 }] }, '2026-12-12'), 'Abierto')
  assert.equal(textoDelEstado(null), '')
})

test('textoDeAjustes: nada sin cierre o sin ajustes; con signo si los hay', () => {
  assert.equal(textoDeAjustes(null), null)
  assert.equal(textoDeAjustes({ cerrado: false, totalAlCerrar: null, ajustesPosteriores: null }), null)
  assert.equal(textoDeAjustes({ cerrado: true, totalAlCerrar: 45500, ajustesPosteriores: 0 }), null)
  assert.equal(textoDeAjustes({ cerrado: true, totalAlCerrar: 45500, ajustesPosteriores: null }), null)
  assert.equal(
    textoDeAjustes({ cerrado: true, totalAlCerrar: 45500, ajustesPosteriores: 3000 }),
    `Al cerrar: $${NB}45.500 · Ajustes posteriores: +$${NB}3.000`)
  assert.equal(
    textoDeAjustes({ cerrado: true, totalAlCerrar: 45500, ajustesPosteriores: -1250.5 }),
    `Al cerrar: $${NB}45.500 · Ajustes posteriores: −$${NB}1.250,50`)
})

test('puedeCerrarElDia: solo un día abierto y que no sea futuro', () => {
  assert.equal(puedeCerrarElDia({ fecha: '2026-12-12', cerrado: false }, '2026-12-12'), true)
  assert.equal(puedeCerrarElDia({ fecha: '2026-12-10', cerrado: false }, '2026-12-12'), true)
  assert.equal(puedeCerrarElDia({ fecha: '2026-12-13', cerrado: false }, '2026-12-12'), false)
  assert.equal(puedeCerrarElDia({ fecha: '2026-12-12', cerrado: true }, '2026-12-12'), false)
  assert.equal(puedeCerrarElDia(null, '2026-12-12'), false)
})

test('textoDeCierre dice cuánto se guarda y qué pasa con lo que llega después', () => {
  assert.equal(
    textoDeCierre({ fecha: '2026-12-12', total: 45500 }, '2026-12-12'),
    `Se guarda el total de hoy: $${NB}45.500. Lo que llegue después va a quedar marcado como “Llegó después del cierre”. No se puede reabrir.`)
  assert.match(textoDeCierre({ fecha: '2026-12-10', total: 0 }, '2026-12-12'), /total de ese día: /)
})

test('textoDelGastoDeOrden y la marca de llegada tardía', () => {
  assert.equal(textoDelGastoDeOrden({ gasto: 12000, gastoInformado: true }), `$${NB}12.000`)
  assert.equal(textoDelGastoDeOrden({ gasto: 0, gastoInformado: false }), 'Sin gasto informado')
  assert.equal(textoDelGastoDeOrden({ gasto: 0, gastoInformado: true }), `$${NB}0`)
  assert.equal(MARCA_TARDIA, 'Llegó después del cierre')
})

test('validarGastoExtra: concepto obligatorio y de hasta 120 caracteres', () => {
  assert.equal(validarGastoExtra({ concepto: '', monto: '100' }).errores.concepto, 'El concepto es obligatorio')
  assert.equal(validarGastoExtra({ concepto: '   ', monto: '100' }).errores.concepto, 'El concepto es obligatorio')
  assert.equal(validarGastoExtra({ concepto: 'a'.repeat(121), monto: '100' }).errores.concepto, 'El concepto admite hasta 120 caracteres')
  assert.equal(validarGastoExtra({ concepto: 'a'.repeat(120), monto: '100' }).errores.concepto, undefined)
  // los espacios de los costados no cuentan
  assert.equal(validarGastoExtra({ concepto: `  ${'a'.repeat(120)}  `, monto: '100' }).valido, true)
})

test('validarGastoExtra: el monto es obligatorio, mayor a 0 y con hasta 2 decimales', () => {
  const monto = (texto) => validarGastoExtra({ concepto: 'Nafta', monto: texto })
  assert.equal(monto('').errores.monto, 'El monto es obligatorio')
  assert.equal(monto(undefined).errores.monto, 'El monto es obligatorio')
  assert.equal(monto('0').errores.monto, 'El monto tiene que ser mayor a 0')
  assert.equal(monto('0,00').errores.monto, 'El monto tiene que ser mayor a 0')
  assert.equal(monto('-5').errores.monto, 'El monto tiene que ser mayor a 0')
  assert.match(monto('1,234').errores.monto, /hasta 2 decimales/)
  assert.match(monto('abc').errores.monto, /Escribí solo el número/)
  assert.match(monto('8.000').errores.monto, /sin puntos de miles/)
})

test('validarGastoExtra acepta la coma decimal argentina y devuelve los valores limpios', () => {
  const r = validarGastoExtra({ concepto: '  Nafta del camión  ', monto: ' 1500,50 ' })
  assert.equal(r.valido, true)
  assert.deepEqual(r.errores, {})
  assert.deepEqual(r.valores, { concepto: 'Nafta del camión', monto: 1500.5 })
  assert.equal(validarGastoExtra({ concepto: 'x', monto: '1500.5' }).valores.monto, 1500.5)
  assert.equal(validarGastoExtra({ concepto: 'x', monto: '2500' }).valores.monto, 2500)
  const dos = validarGastoExtra({ concepto: '', monto: '' })
  assert.equal(dos.valido, false)
  assert.deepEqual(Object.keys(dos.errores), ['concepto', 'monto'])
})

test('partes diarios: título con año, estado, tardías, ajustes y orden', () => {
  assert.equal(tituloDelParte('2026-12-12'), 'Sábado 12/12/2026')
  assert.equal(tituloDelParte('mal'), '')
  assert.equal(estadoDelParte({ cerrado: false }), 'Abierto')
  assert.equal(estadoDelParte({ cerrado: true, forma: 'AUTOMATICO' }), 'Cerrado automático')
  assert.equal(estadoDelParte({ cerrado: true, forma: 'MANUAL', cerradoPor: 'Carlos Pérez' }), 'Cerrado por Carlos Pérez')
  assert.equal(estadoDelParte({ cerrado: true, forma: 'MANUAL' }), 'Cerrado')
  assert.equal(textoDeTardias(0), null)
  assert.equal(textoDeTardias(null), null)
  assert.equal(textoDeTardias(1), '1 llegó después del cierre')
  assert.equal(textoDeTardias(3), '3 llegaron después del cierre')
  assert.equal(textoDeAjustesDelParte({ ajustesPosteriores: null }), null)
  assert.equal(textoDeAjustesDelParte({ ajustesPosteriores: 0 }), null)
  assert.equal(textoDeAjustesDelParte({ ajustesPosteriores: 3000 }), `Ajustes: +$${NB}3.000`)
  assert.equal(textoDeAjustesDelParte({ ajustesPosteriores: -500 }), `Ajustes: −$${NB}500`)
  assert.deepEqual(ordenarPartes([{ fecha: '2026-12-10' }, { fecha: '2026-12-12' }, { fecha: '2026-11-30' }]).map((p) => p.fecha),
    ['2026-12-12', '2026-12-10', '2026-11-30'])
})

test('sumaDeExtras suma a centavos sin errores de decimales', () => {
  assert.equal(sumaDeExtras([{ monto: 0.1 }, { monto: 0.2 }]), 0.3)
  assert.equal(sumaDeExtras([{ monto: 1500.5 }, { monto: 2000 }]), 3500.5)
  assert.equal(sumaDeExtras([]), 0)
})

test('extrasDelCapataz pone arriba los sin enviar (marcados) y después los del servidor', () => {
  const capataz = { id: 5, nombre: 'Carlos', apellido: 'Ríos' }
  const pendiente = crearGastoExtra(capataz, { concepto: 'Nafta', monto: 100 }, { numero: 'n1', ahora: new Date('2026-12-12T13:00:00Z') })
  const chocado = { ...crearGastoExtra(capataz, { concepto: 'Otro', monto: 5 }, { numero: 'n2' }), estado: 'CONFLICTO' }
  const lista = extrasDelCapataz([{ id: 9, concepto: 'Viejo', monto: 50, tardio: false }], [pendiente, chocado])
  assert.deepEqual(lista.map((e) => [e.id, e.concepto, Boolean(e.sinEnviar)]), [[null, 'Nafta', true], [9, 'Viejo', false]])
  assert.equal(lista[0].claveLocal, 'n1')
})
