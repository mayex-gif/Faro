import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CANCELAR, FINALIZAR, MAX_MOTIVO, detalleDeCierre, PREFIJO_MOTIVO, armarCancelacion, armarFinalizacion, avisoOtrasAbiertas,
  casillaDelLugar, esCancelacion, esFinalizacion, formatearPesos, hayErrores, lugaresDespuesDelCierre, mensajeDeCierre, mensajeDeErrorCierre,
  otrasAbiertasDelLugar, popUpDelCambio, resumenLugares, textoMontoDeclarado, validarGasto,
  gastoInicial, diferenciaDeGasto, textoDiferencia, formatearDiferencia, textoGastoDeLaOrden,
  validarHoraTerminado, valorHoraLocal,
  pasosDeFinalizar, textoResumenCierre,
} from '../src/utils/cierreOrden.js'
import { MAX_TEXTO } from '../src/utils/comentarios.js'

const PENDIENTE = { id: 1, nombre: 'Pendiente', cierre: false }
const EN_CURSO = { id: 3, nombre: 'En curso', cierre: false }
const FINALIZADA = { id: 4, nombre: 'Finalizada', cierre: true }
const CANCELADA = { id: 5, nombre: 'Cancelada', cierre: true }
const ESTADOS = [PENDIENTE, EN_CURSO, FINALIZADA, CANCELADA]

const apagada = { id: 9, tipo: 'LUMINARIA', estadoOperativo: false, instalada: true }

// ===================== Qué pop-up abre cada botón =====================

test('finalizar abre el pop-up de Finalizar y cancelar el de Cancelar', () => {
  assert.equal(popUpDelCambio(FINALIZADA), FINALIZAR)
  assert.equal(popUpDelCambio(CANCELADA), CANCELAR)
  assert.equal(popUpDelCambio(EN_CURSO), null) // los demás estados no piden nada
  assert.equal(popUpDelCambio(null), null)
})

test('la cancelación se reconoce por el nombre (los estados son configurables)', () => {
  assert.equal(esCancelacion({ id: 8, nombre: '  cancelado por lluvia', cierre: true }), true)
  assert.equal(esCancelacion({ id: 8, nombre: 'Cancelar', cierre: false }), false) // si no cierra, no es cancelación
  assert.equal(esFinalizacion({ id: 9, nombre: 'Resuelta', cierre: true }), true)
  assert.equal(esFinalizacion(EN_CURSO), false)
})

// ===================== Otros trabajos abiertos en el mismo lugar =====================

test('cuenta los otros trabajos abiertos del lugar, sin contar esta OT ni las cerradas', () => {
  const esta = { id: 10, lugarId: 9, estadoId: 3 }
  const ordenes = [
    esta,
    { id: 11, lugarId: 9, estadoId: 1 },  // abierta, mismo lugar → cuenta
    { id: 12, lugarId: '9', estadoId: 3 }, // el id puede venir como texto → cuenta
    { id: 13, lugarId: 9, estadoId: 4 },  // finalizada → no
    { id: 14, lugarId: 9, estadoId: 5 },  // cancelada → no
    { id: 15, lugarId: 2, estadoId: 1 },  // otro lugar → no
  ]
  assert.equal(otrasAbiertasDelLugar(esta, ordenes, ESTADOS), 2)
  assert.equal(otrasAbiertasDelLugar(esta, [esta], ESTADOS), 0)
  assert.equal(otrasAbiertasDelLugar(null, ordenes, ESTADOS), 0)
})

test('el aviso de otros trabajos abiertos, en singular y en plural', () => {
  assert.equal(avisoOtrasAbiertas(0), '')
  assert.equal(avisoOtrasAbiertas(1), 'Este lugar tiene 1 trabajo abierto más')
  assert.equal(avisoOtrasAbiertas(3), 'Este lugar tiene 3 trabajos abiertos más')
})

// ===================== La casilla "El lugar quedó funcionando" =====================

test('un lugar fuera de servicio y sin otros trabajos: la casilla aparece marcada', () => {
  assert.deepEqual(casillaDelLugar(apagada, 0), { mostrar: true, marcada: true, aviso: '' })
  // Sirve para todos los tipos de lugar
  assert.equal(casillaDelLugar({ tipo: 'CALLE', estadoOperativo: false }, 0).mostrar, true)
  assert.equal(casillaDelLugar({ tipo: 'ESPACIO_VERDE', estadoOperativo: false }, 0).mostrar, true)
})

test('si el lugar tiene otros trabajos abiertos, la casilla viene desmarcada y con el aviso', () => {
  assert.deepEqual(casillaDelLugar(apagada, 2),
    { mostrar: true, marcada: false, aviso: 'Este lugar tiene 2 trabajos abiertos más' })
})

test('si el lugar ya funciona, no se sabe cómo está o es una luminaria a futuro, la casilla no aparece', () => {
  assert.deepEqual(casillaDelLugar({ ...apagada, estadoOperativo: true }, 3), { mostrar: false, marcada: false, aviso: '' })
  assert.equal(casillaDelLugar(null, 0).mostrar, false)
  assert.equal(casillaDelLugar({ ...apagada, estadoOperativo: null }, 0).mostrar, false)
  assert.equal(casillaDelLugar({ ...apagada, instalada: false }, 0).mostrar, false)
})

// ===================== Monto declarado y "¿Cuánto se gastó en total?" =====================

test('el monto declarado se muestra en pesos, o se avisa que no se declaró', () => {
  assert.equal(textoMontoDeclarado(12000), 'Monto aproximado declarado: $\u00a012.000')
  assert.equal(textoMontoDeclarado(8000.5), 'Monto aproximado declarado: $\u00a08.000,50')
  assert.equal(textoMontoDeclarado(0), 'Monto aproximado declarado: $\u00a00')
  assert.equal(textoMontoDeclarado(null), 'No se declaró un monto')
  assert.equal(textoMontoDeclarado(undefined), 'No se declaró un monto')
  assert.equal(formatearPesos(1234567.891), '$\u00a01.234.567,89')
})

test('el gasto total vacío es válido: no se informó', () => {
  assert.deepEqual(validarGasto(''), { valor: null, error: null })
  assert.deepEqual(validarGasto('   '), { valor: null, error: null })
  assert.deepEqual(validarGasto(undefined), { valor: null, error: null })
})

test('el gasto total acepta enteros y hasta 2 decimales, con punto o con coma', () => {
  assert.deepEqual(validarGasto('8000'), { valor: 8000, error: null })
  assert.deepEqual(validarGasto(' 8000,5 '), { valor: 8000.5, error: null })
  assert.deepEqual(validarGasto('8000.50'), { valor: 8000.5, error: null })
  assert.deepEqual(validarGasto('0'), { valor: 0, error: null })
  assert.deepEqual(validarGasto(1500), { valor: 1500, error: null }) // por si llega como número
})

test('el gasto total rechaza negativos, más de 2 decimales, puntos de miles y letras', () => {
  assert.equal(validarGasto('-1').error, 'El gasto no puede ser negativo.')
  assert.equal(validarGasto('10,555').error, 'Escribí el monto con hasta 2 decimales (ej: 8000 o 8000,50).')
  assert.equal(validarGasto('8.000').error, 'Escribí solo el número, sin puntos de miles (ej: 8000 o 8000,50).')
  assert.equal(validarGasto('$\u00a0500').error, 'Escribí solo el número, sin puntos de miles (ej: 8000 o 8000,50).')
  assert.equal(validarGasto('1234567890123').error, 'El monto es demasiado grande.') // 13 enteros
  assert.deepEqual(validarGasto('999999999999,99'), { valor: 999999999999.99, error: null }) // 12 enteros: entra
  assert.equal(validarGasto('-1').valor, null)
})

test('el gasto total viene cargado con lo declarado (o vacío si no se declaró)', () => {
  assert.equal(gastoInicial(20000), '20000')
  assert.equal(gastoInicial(8000.5), '8000,50')       // como lo escribiría la persona
  assert.equal(gastoInicial('15000.00'), '15000')     // por si llega como texto
  assert.equal(gastoInicial(0), '0')
  assert.equal(gastoInicial(null), '')
  assert.equal(gastoInicial(undefined), '')
  assert.equal(gastoInicial(''), '')
  // Lo que viene cargado pasa la validación tal cual
  assert.deepEqual(validarGasto(gastoInicial(8000.5)), { valor: 8000.5, error: null })
})

test('la diferencia es gastado − declarado, redondeada a centavos', () => {
  assert.equal(diferenciaDeGasto(15000, 20000), -5000)
  assert.equal(diferenciaDeGasto(23000, 20000), 3000)
  assert.equal(diferenciaDeGasto(20000, 20000), 0)
  assert.equal(diferenciaDeGasto(0.3, 0.1), 0.2)
  assert.equal(diferenciaDeGasto(15000, null), null)   // no se declaró: no hay diferencia
  assert.equal(diferenciaDeGasto(null, 20000), null)   // no se informó el gasto
})

test('debajo del campo se ve la diferencia con lo declarado mientras se escribe', () => {
  assert.equal(textoDiferencia('15000', 20000), 'Se gastó $\u00a05.000 menos de lo declarado')
  assert.equal(textoDiferencia('23000,50', 20000), 'Se gastó $\u00a03.000,50 más de lo declarado')
  assert.equal(textoDiferencia('20000', 20000), 'Lo mismo que se declaró')
  assert.equal(textoDiferencia('0', 5000), 'Se gastó $\u00a05.000 menos de lo declarado')
  // Sin nada que comparar o con lo escrito a medias: no dice nada (el error lo marca la validación al finalizar)
  assert.equal(textoDiferencia('', 20000), '')
  assert.equal(textoDiferencia('15000', null), '')
  assert.equal(textoDiferencia('15.000', 20000), '')
  assert.equal(textoDiferencia('-1', 20000), '')
})

test('la tabla de Trabajos muestra lo gastado y la diferencia con signo', () => {
  assert.equal(textoGastoDeLaOrden({ gastoReal: 15000, montoAproximado: 20000 }), 'Gastado $\u00a015.000 (\u2212$\u00a05.000)')
  assert.equal(textoGastoDeLaOrden({ gastoReal: 23000.5, montoAproximado: 20000 }), 'Gastado $\u00a023.000,50 (+$\u00a03.000,50)')
  assert.equal(textoGastoDeLaOrden({ gastoReal: 20000, montoAproximado: 20000 }), 'Gastado $\u00a020.000 (lo declarado)')
  assert.equal(textoGastoDeLaOrden({ gastoReal: 4500, montoAproximado: null }), 'Gastado $\u00a04.500')
  assert.equal(textoGastoDeLaOrden({ gastoReal: null, montoAproximado: 20000 }), '')
  assert.equal(formatearDiferencia(-5000), '\u2212$\u00a05.000')
  assert.equal(formatearDiferencia(0), '$\u00a00')
  assert.equal(formatearDiferencia(null), '')
})

// ===================== Lo que se manda al finalizar =====================

const marcada = casillaDelLugar(apagada, 0)

test('finalizar con todo vacío anda: solo viaja el estado nuevo', () => {
  const sinCasilla = casillaDelLugar({ ...apagada, estadoOperativo: true }, 0)
  assert.deepEqual(armarFinalizacion(FINALIZADA, { casilla: sinCasilla }),
    { errores: {}, comentario: null, cambio: { estadoId: 4 } })
  assert.deepEqual(armarFinalizacion(FINALIZADA), { errores: {}, comentario: null, cambio: { estadoId: 4 } })
})

test('finalizar con la casilla, el gasto total, un comentario y fotos', () => {
  const foto = { nombre: 'foto.jpg' }
  const armado = armarFinalizacion(FINALIZADA, {
    casilla: marcada, lugarFunciona: true, gasto: '8000,50', comentario: '  Cambiamos la lámpara  ', fotos: [foto],
  })
  assert.deepEqual(armado.errores, {})
  assert.deepEqual(armado.cambio, { estadoId: 4, lugarFunciona: true, gastoReal: 8000.5 })
  assert.deepEqual(armado.comentario, { texto: 'Cambiamos la lámpara', fotos: [foto] })
})

test('si el gasto quedó como venía cargado, viaja igual (queda confirmado que se gastó lo declarado)', () => {
  assert.deepEqual(armarFinalizacion(FINALIZADA, { gasto: gastoInicial(20000) }).cambio, { estadoId: 4, gastoReal: 20000 })
  // Un gasto de 0 también viaja; si lo borran, no viaja (no se informó)
  assert.deepEqual(armarFinalizacion(FINALIZADA, { gasto: '0' }).cambio, { estadoId: 4, gastoReal: 0 })
  assert.deepEqual(armarFinalizacion(FINALIZADA, { gasto: '' }).cambio, { estadoId: 4 })
  assert.equal('gastoAdicional' in armarFinalizacion(FINALIZADA, { gasto: '100' }).cambio, false)
})

test('si la casilla aparece y la desmarcan, viaja lugarFunciona: false (el lugar queda como está)', () => {
  const desmarcada = casillaDelLugar(apagada, 1)
  assert.deepEqual(armarFinalizacion(FINALIZADA, { casilla: desmarcada, lugarFunciona: false }).cambio,
    { estadoId: 4, lugarFunciona: false })
})

test('si la casilla no aparece, no viaja (el backend hace lo de siempre)', () => {
  const sinCasilla = casillaDelLugar(null, 0)
  assert.equal('lugarFunciona' in armarFinalizacion(FINALIZADA, { casilla: sinCasilla, lugarFunciona: true }).cambio, false)
})

test('solo fotos, sin texto, también es un comentario de evidencia', () => {
  const fotos = [{ n: 1 }, { n: 2 }]
  assert.deepEqual(armarFinalizacion(FINALIZADA, { fotos }).comentario, { texto: '', fotos })
})

test('con un gasto mal escrito o un comentario muy largo hay errores y no se manda nada', () => {
  const armado = armarFinalizacion(FINALIZADA, { gasto: '-5', comentario: 'x'.repeat(MAX_TEXTO + 1) })
  assert.equal(hayErrores(armado.errores), true)
  assert.equal(armado.errores.gasto, 'El gasto no puede ser negativo.')
  assert.equal(armado.errores.comentario, `El comentario puede tener hasta ${MAX_TEXTO} caracteres.`)
  assert.equal(armado.comentario, null)
  assert.equal(hayErrores({}), false)
})

test('más de 5 fotos es un error', () => {
  const armado = armarFinalizacion(FINALIZADA, { fotos: [1, 2, 3, 4, 5, 6] })
  assert.equal(armado.errores.comentario, 'Se pueden agregar hasta 5 fotos.')
})

// ===================== Lo que se manda al cancelar =====================

test('cancelar sin motivo: solo viaja el estado nuevo', () => {
  assert.deepEqual(armarCancelacion(CANCELADA, '   '), { errores: {}, comentario: null, cambio: { estadoId: 5 } })
  assert.deepEqual(armarCancelacion(CANCELADA), { errores: {}, comentario: null, cambio: { estadoId: 5 } })
})

test('cancelar con motivo: va como comentario "Motivo de la cancelación: …"', () => {
  assert.deepEqual(armarCancelacion(CANCELADA, ' Lo arregló la cooperativa '), {
    errores: {},
    comentario: { texto: 'Motivo de la cancelación: Lo arregló la cooperativa', fotos: [] },
    cambio: { estadoId: 5 },
  })
})

test('el motivo entra entero en un comentario (con el "Motivo de la cancelación: " adelante)', () => {
  assert.equal(PREFIJO_MOTIVO.length + MAX_MOTIVO, MAX_TEXTO)
  assert.deepEqual(armarCancelacion(CANCELADA, 'x'.repeat(MAX_MOTIVO)).errores, {})
  const largo = armarCancelacion(CANCELADA, 'x'.repeat(MAX_MOTIVO + 1))
  assert.equal(largo.errores.motivo, `El motivo puede tener hasta ${MAX_MOTIVO} caracteres.`)
  assert.equal(largo.comentario, null)
})

// ===================== Después de finalizar =====================

test('el aviso después de finalizar dice si se guardó el comentario y cuántas fotos', () => {
  const orden = { id: 12, estadoNombre: 'Finalizada' }
  assert.equal(mensajeDeCierre(orden, null), 'La OT #12 pasó a "Finalizada".')
  assert.equal(mensajeDeCierre(orden, { texto: 'Listo', fotos: [] }), 'La OT #12 pasó a "Finalizada". Se guardó el comentario.')
  assert.equal(mensajeDeCierre(orden, { texto: 'Listo', fotos: [1] }), 'La OT #12 pasó a "Finalizada". Se guardó el comentario con 1 foto.')
  assert.equal(mensajeDeCierre(orden, { texto: '', fotos: [1, 2] }), 'La OT #12 pasó a "Finalizada". Se guardaron 2 fotos.')
})

test('de cada lugar se guarda solo cómo está (sin la geometría)', () => {
  const lugares = [{ id: 1, nombre: 'Poste', tipo: 'LUMINARIA', estadoOperativo: false, instalada: true, ubicacion: { type: 'Point' } }]
  assert.deepEqual(resumenLugares(lugares), [{ id: 1, tipo: 'LUMINARIA', estadoOperativo: false, instalada: true }])
  assert.deepEqual(resumenLugares(), [])
})

test('después de finalizar, el lugar queda como lo deja el backend', () => {
  const lugares = [
    { id: 1, tipo: 'CALLE', estadoOperativo: false },
    { id: 2, tipo: 'LUMINARIA', estadoOperativo: false, instalada: true },
    { id: 3, tipo: 'LUMINARIA', estadoOperativo: false, instalada: false },
  ]
  // Casilla marcada: vuelve a funcionar (cualquier tipo)
  assert.equal(lugaresDespuesDelCierre(lugares, 1, { estadoId: 4, lugarFunciona: true })[0].estadoOperativo, true)
  // Casilla desmarcada: queda como estaba
  assert.equal(lugaresDespuesDelCierre(lugares, 2, { estadoId: 4, lugarFunciona: false })[1].estadoOperativo, false)
  // Sin casilla: la luminaria vuelve sola; la calle no
  assert.equal(lugaresDespuesDelCierre(lugares, 2, { estadoId: 4 })[1].estadoOperativo, true)
  assert.equal(lugaresDespuesDelCierre(lugares, 1, { estadoId: 4 })[0].estadoOperativo, false)
  // Una luminaria a futuro nunca se toca
  assert.equal(lugaresDespuesDelCierre(lugares, 3, { estadoId: 4, lugarFunciona: true })[2].estadoOperativo, false)
  // Los demás lugares no cambian
  assert.equal(lugaresDespuesDelCierre(lugares, '1', { lugarFunciona: true })[1], lugares[1])
})

test('el mensaje de error dice qué parte falló', () => {
  const sinRed = Object.assign(new TypeError('Failed to fetch'), { etapa: 'comentario' })
  assert.equal(mensajeDeErrorCierre(sinRed),
    'No se pudo guardar el comentario: No hay conexión con el servidor. Probá de nuevo en un rato. La OT sigue abierta.')
  const pesadas = Object.assign(new Error('x'), { etapa: 'comentario', estado: 413 })
  assert.equal(mensajeDeErrorCierre(pesadas),
    'No se pudo guardar el comentario: Las fotos pesan demasiado. Probá con menos fotos. La OT sigue abierta.')
  const conflicto = Object.assign(new Error('No se puede pasar una orden de Pendiente a Finalizada'), { etapa: 'estado', conComentario: true })
  assert.equal(mensajeDeErrorCierre(conflicto),
    'El comentario se guardó, pero no se pudo finalizar la OT: No se puede pasar una orden de Pendiente a Finalizada')
  assert.equal(mensajeDeErrorCierre(Object.assign(new Error('Esta orden no es de tu cuadrilla'), { etapa: 'estado' })),
    'No se pudo finalizar la OT: Esta orden no es de tu cuadrilla')
})

test('el cartel del cuaderno dice qué se marcó en el pop-up', () => {
  assert.equal(detalleDeCierre({ lugarFunciona: true, gastoReal: 15000 }), 'El lugar queda funcionando · Gasto total $\u00a015.000')
  assert.equal(detalleDeCierre({ lugarFunciona: false }), 'El lugar sigue fuera de servicio')
  assert.equal(detalleDeCierre({ gastoReal: 0 }), 'Gasto total $\u00a00')
  // Una comanda que quedó en el cuaderno con el pop-up viejo (#74)
  assert.equal(detalleDeCierre({ gastoAdicional: 1500 }), 'Gasto adicional $\u00a01.500')
  assert.equal(detalleDeCierre({ estadoId: 4 }), '')
})

test('al cancelar, el aviso habla del motivo y el error dice "cancelar"', () => {
  const orden = { id: 12, estadoNombre: 'Cancelada' }
  const { comentario } = armarCancelacion(CANCELADA, 'Lo arregló la cooperativa')
  assert.equal(mensajeDeCierre(orden, comentario), 'La OT #12 pasó a "Cancelada". Se guardó el motivo.')
  const sinRed = Object.assign(new TypeError('Failed to fetch'), { etapa: 'comentario' })
  assert.equal(mensajeDeErrorCierre(sinRed, { cancelar: true }),
    'No se pudo guardar el motivo: No hay conexión con el servidor. Probá de nuevo en un rato. La OT sigue abierta.')
  const conflicto = Object.assign(new Error('Esta orden no es de tu cuadrilla'), { etapa: 'estado', conComentario: true })
  assert.equal(mensajeDeErrorCierre(conflicto, { cancelar: true }),
    'El motivo se guardó, pero no se pudo cancelar la OT: Esta orden no es de tu cuadrilla')
  assert.equal(mensajeDeErrorCierre(new Error('x'), { cancelar: true }), 'No se pudo cancelar la OT: x')
})

// ===================== ¿Cuándo terminó el trabajo? =====================

// Hora local sin huso, como la da un <input type="datetime-local">, y los instantes que usan estas pruebas
const AHORA = new Date(2026, 11, 9, 14, 30, 0)
const CREACION = '2026-12-09T08:00:00'
const hace = (minutos) => valorHoraLocal(new Date(AHORA.getTime() - minutos * 60000))

test('la hora de terminado que se tocó entra en el cambio como instante ISO con huso', () => {
  const armado = armarFinalizacion(FINALIZADA, { horaTerminado: hace(90), horaTocada: true, fechaCreacion: CREACION, ahora: AHORA })
  assert.deepEqual(armado.errores, {})
  assert.deepEqual(armado.cambio, { estadoId: 4, terminadoEn: new Date(2026, 11, 9, 13, 0).toISOString() })
  assert.match(armado.cambio.terminadoEn, /Z$/)
})

test('si no se tocó el campo, terminadoEn NO viaja aunque tenga la hora de ahora puesta', () => {
  const armado = armarFinalizacion(FINALIZADA, { horaTerminado: valorHoraLocal(AHORA), horaTocada: false, fechaCreacion: CREACION, ahora: AHORA })
  assert.deepEqual(armado.cambio, { estadoId: 4 })
  assert.equal('terminadoEn' in armado.cambio, false)
  // Tampoco se controla: un reloj adelantado no puede trabar el cierre si nadie tocó el campo
  const adelantado = armarFinalizacion(FINALIZADA, { horaTerminado: hace(-600), horaTocada: false, ahora: AHORA })
  assert.deepEqual(adelantado, { errores: {}, comentario: null, cambio: { estadoId: 4 } })
})

test('la hora vacía no viaja y no es un error', () => {
  const armado = armarFinalizacion(FINALIZADA, { horaTerminado: '', horaTocada: true, fechaCreacion: CREACION, ahora: AHORA })
  assert.deepEqual(armado, { errores: {}, comentario: null, cambio: { estadoId: 4 } })
})

test('una hora futura es un error y no entra en el cambio', () => {
  const armado = armarFinalizacion(FINALIZADA, { horaTerminado: hace(-5), horaTocada: true, fechaCreacion: CREACION, ahora: AHORA })
  assert.deepEqual(armado.errores, { terminadoEn: 'La hora no puede ser posterior a ahora.' })
  assert.equal('terminadoEn' in armado.cambio, false)
  assert.equal(hayErrores(armado.errores), true)
})

test('una hora anterior a la creación de la orden es un error', () => {
  const armado = armarFinalizacion(FINALIZADA, { horaTerminado: '2026-12-09T07:59', horaTocada: true, fechaCreacion: CREACION, ahora: AHORA })
  assert.deepEqual(armado.errores, { terminadoEn: 'La hora no puede ser anterior a la creación de la orden.' })
  assert.equal('terminadoEn' in armado.cambio, false)
})

test('exactamente igual a la fecha de creación es válido (y "ahora" también)', () => {
  assert.equal(validarHoraTerminado('2026-12-09T08:00', { fechaCreacion: CREACION, ahora: AHORA }), null)
  assert.equal(validarHoraTerminado(valorHoraLocal(AHORA), { fechaCreacion: CREACION, ahora: AHORA }), null)
  const armado = armarFinalizacion(FINALIZADA, { horaTerminado: '2026-12-09T08:00', horaTocada: true, fechaCreacion: CREACION, ahora: AHORA })
  assert.deepEqual(armado.errores, {})
  assert.equal(armado.cambio.terminadoEn, new Date(2026, 11, 9, 8, 0).toISOString())
})

test('una OT sin fechaCreacion no explota: solo se controla que no sea futura', () => {
  for (const fechaCreacion of [undefined, null, '']) {
    assert.equal(validarHoraTerminado('2020-01-01T00:00', { fechaCreacion, ahora: AHORA }), null)
  }
  const armado = armarFinalizacion(FINALIZADA, { horaTerminado: hace(30), horaTocada: true, ahora: AHORA })
  assert.deepEqual(armado.errores, {})
  assert.ok(armado.cambio.terminadoEn)
  assert.equal(validarHoraTerminado(hace(-5), { ahora: AHORA }), 'La hora no puede ser posterior a ahora.')
})

test('"terminó ayer, lo cargo hoy" se puede expresar y la fecha de creación sin huso (o con huso) se entiende', () => {
  assert.equal(validarHoraTerminado('2026-12-08T18:00', { fechaCreacion: '2026-12-08T09:00:00', ahora: AHORA }), null)
  assert.equal(valorHoraLocal('2026-12-09T08:00:00'), '2026-12-09T08:00')
  assert.equal(valorHoraLocal('no es una fecha'), '')
})

test('un error de hora se suma a los de gasto y comentario', () => {
  const armado = armarFinalizacion(FINALIZADA, { horaTerminado: hace(-5), horaTocada: true, gasto: '-1', ahora: AHORA })
  assert.deepEqual(Object.keys(armado.errores).sort(), ['gasto', 'terminadoEn'])
})

// ===================== Pasos del pop-up en el celular =====================

test('pasosDeFinalizar: tres pasos si se pregunta por el lugar, dos si no', () => {
  assert.deepEqual(pasosDeFinalizar(casillaDelLugar(apagada)), ['estado', 'gasto', 'evidencia'])
  assert.deepEqual(pasosDeFinalizar(casillaDelLugar({ id: 1, estadoOperativo: true })), ['gasto', 'evidencia'])
})

test('pasosDeFinalizar no explota si no le pasan nada', () => {
  assert.deepEqual(pasosDeFinalizar(), ['gasto', 'evidencia'])
  assert.deepEqual(pasosDeFinalizar(null), ['gasto', 'evidencia'])
})

// ===================== Resumen "Vas a cerrar: …" =====================

const ORDEN_RESUMEN = { id: 7, descripcion: 'Poda', lugarNombre: 'Plaza principal' }
const CASILLA_VISIBLE = casillaDelLugar(apagada)
const CASILLA_OCULTA = casillaDelLugar(null)

test('textoResumenCierre con todo completo', () => {
  assert.equal(
    textoResumenCierre(ORDEN_RESUMEN, { casilla: CASILLA_VISIBLE, lugarFunciona: true, gasto: '12000' }),
    `Poda en Plaza principal · quedó funcionando · ${formatearPesos(12000)}`,
  )
})

test('textoResumenCierre con la casilla desmarcada dice que sigue con problemas', () => {
  const texto = textoResumenCierre(ORDEN_RESUMEN, { casilla: CASILLA_VISIBLE, lugarFunciona: false, gasto: '' })
  assert.equal(texto, 'Poda en Plaza principal · sigue con problemas')
})

test('textoResumenCierre sin casilla no menciona el estado del lugar', () => {
  const texto = textoResumenCierre(ORDEN_RESUMEN, { casilla: CASILLA_OCULTA, lugarFunciona: false, gasto: '500' })
  assert.equal(texto, `Poda en Plaza principal · ${formatearPesos(500)}`)
  assert.ok(!texto.includes('funcionando') && !texto.includes('problemas'))
})

test('textoResumenCierre con el gasto vacío no menciona plata', () => {
  assert.equal(textoResumenCierre(ORDEN_RESUMEN, { casilla: CASILLA_OCULTA, lugarFunciona: false, gasto: '  ' }), 'Poda en Plaza principal')
})

test('textoResumenCierre con el gasto mal escrito no menciona plata', () => {
  for (const malo of ['abc', '8.000', '-5', '12,345']) {
    const texto = textoResumenCierre(ORDEN_RESUMEN, { casilla: CASILLA_OCULTA, lugarFunciona: false, gasto: malo })
    assert.equal(texto, 'Poda en Plaza principal', `gasto "${malo}"`)
  }
})

test('textoResumenCierre sin lugarNombre muestra solo la descripción', () => {
  assert.equal(textoResumenCierre({ id: 7, descripcion: 'Poda' }, { casilla: CASILLA_OCULTA, gasto: '' }), 'Poda')
})

// SEGURIDAD: este test existe porque Boolean('no') da true en JavaScript. Si alguna vez se pasa el texto 'no'
// del botón en vez del booleano, el lugar quedaría marcado como arreglado cuando el capataz dijo que no funciona.
test('SEGURIDAD: con lugarFunciona false el resumen dice "sigue con problemas" y NUNCA "quedó funcionando"', () => {
  const texto = textoResumenCierre(ORDEN_RESUMEN, { casilla: CASILLA_VISIBLE, lugarFunciona: false, gasto: '1000' })
  assert.ok(texto.includes('sigue con problemas'))
  assert.ok(!texto.includes('quedó funcionando'))
})
