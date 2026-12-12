// Reglas del "Gasto del día" (la caja del día con cierre automático a las 00:00 o manual).
// Son funciones puras: no usan React ni hacen pedidos, así se pueden probar solas (tests/gastoDiario.test.js).
// Las fechas del día son textos "AAAA-MM-DD" y se tratan como fecha de calendario: nunca con new Date('2026-12-12'),
// porque eso se interpreta en UTC y en Argentina se corre al día anterior.
import { formatearDiferencia, formatearPesos, validarGasto } from './cierreOrden.js'
import { hoyArgentina } from './recurrencia.js'
import { gastosExtraSinEnviar } from '../offline/datosCola.js'

// La marca de una OT o un gasto extra que llegó cuando su día ya estaba cerrado
export const MARCA_TARDIA = 'Llegó después del cierre'

// Lo mismo que el backend: el concepto de un gasto extra admite hasta 120 caracteres
export const MAX_CONCEPTO = 120

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
const FORMATO_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/

// Qué día es hoy en Argentina, como "AAAA-MM-DD" (la cuenta ya existe en utils/recurrencia.js: se reusa)
export const hoyEnArgentina = hoyArgentina

// Parte "AAAA-MM-DD" en números. null si no es una fecha de calendario válida (ej. "2026-02-30").
function partesDeFecha(fecha) {
  const m = FORMATO_FECHA.exec(String(fecha ?? ''))
  if (!m) return null
  const [anio, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const control = new Date(Date.UTC(anio, mes - 1, dia))
  if (control.getUTCFullYear() !== anio || control.getUTCMonth() !== mes - 1 || control.getUTCDate() !== dia) return null
  return { anio, mes, dia }
}

// Suma (o resta) días a una fecha "AAAA-MM-DD" usando UTC solo como calculadora de calendario
function sumarDias(fecha, cantidad) {
  const partes = partesDeFecha(fecha)
  if (!partes) return null
  const nueva = new Date(Date.UTC(partes.anio, partes.mes - 1, partes.dia + cantidad))
  return nueva.toISOString().slice(0, 10)
}

export function diaAnterior(fecha) {
  return sumarDias(fecha, -1)
}

export function diaSiguiente(fecha) {
  return sumarDias(fecha, 1)
}

// No se navega al futuro: solo se puede ir al día siguiente si ese día no es posterior a hoy
export function puedeIrAlSiguiente(fecha, hoy) {
  const siguiente = diaSiguiente(fecha)
  return siguiente != null && partesDeFecha(hoy) != null && siguiente <= hoy
}

// "Viernes 12/12", o "Hoy · Viernes 12/12" si es hoy
export function tituloDelDia(fecha, hoy) {
  const partes = partesDeFecha(fecha)
  if (!partes) return ''
  const diaSemana = DIAS[new Date(Date.UTC(partes.anio, partes.mes - 1, partes.dia)).getUTCDay()]
  const titulo = `${diaSemana} ${String(partes.dia).padStart(2, '0')}/${String(partes.mes).padStart(2, '0')}`
  return fecha === hoy ? `Hoy · ${titulo}` : titulo
}

// "18:40" a partir de "2026-12-12T18:40:12.345" (hora del servidor, sin zona: no se convierte nada)
function horaDe(cerradoEn) {
  const m = /T(\d{2}:\d{2})/.exec(String(cerradoEn ?? ''))
  return m ? m[1] : null
}

// Lo que se ve debajo del título: "Abierto", "Cerrado a las 00:00 (automático)", "Cerrado por Carlos Pérez a las 18:40"
// o, en un día pasado sin movimiento y sin cierre, "Sin gastos".
export function textoDelEstado(dia, hoy) {
  if (!dia) return ''
  if (!dia.cerrado) {
    const sinMovimiento = (dia.ordenes?.length ?? 0) === 0 && (dia.extras?.length ?? 0) === 0
    if (hoy && dia.fecha && dia.fecha < hoy && sinMovimiento) return 'Sin gastos'
    return 'Abierto'
  }
  const hora = horaDe(dia.cerradoEn)
  const aLas = hora ? ` a las ${hora}` : ''
  if (dia.forma === 'AUTOMATICO') return `Cerrado${aLas} (automático)`
  return dia.cerradoPor ? `Cerrado por ${dia.cerradoPor}${aLas}` : `Cerrado${aLas}`
}

// Si después del cierre llegó algo (una OT sin señal, un extra cargado tarde), se ve cuánto era al cerrar:
// "Al cerrar: $ 45.500 · Ajustes posteriores: +$ 3.000". null si no hay cierre o no hubo ajustes.
export function textoDeAjustes(dia) {
  if (!dia?.cerrado) return null
  const ajustes = Number(dia.ajustesPosteriores)
  if (dia.ajustesPosteriores == null || !Number.isFinite(ajustes) || ajustes === 0) return null
  return `Al cerrar: ${formatearPesos(dia.totalAlCerrar)} · Ajustes posteriores: ${formatearDiferencia(ajustes)}`
}

// El gasto de una fila de OT: el monto, o "Sin gasto informado" si no se informó ninguno
export function textoDelGastoDeOrden(orden) {
  return orden?.gastoInformado === false ? 'Sin gasto informado' : formatearPesos(orden?.gasto ?? 0)
}

// Se puede cerrar un día que está abierto y que no es futuro (el backend responde 400 si es futuro)
export function puedeCerrarElDia(dia, hoy) {
  return Boolean(dia) && dia.cerrado === false && partesDeFecha(dia.fecha) != null && dia.fecha <= hoy
}

// Lo que explica el pop-up de "Cerrar el día": cuánto se guarda y qué pasa con lo que llegue después
export function textoDeCierre(dia, hoy) {
  const cuando = dia?.fecha === hoy ? 'hoy' : 'ese día'
  return `Se guarda el total de ${cuando}: ${formatearPesos(dia?.total ?? 0)}. Lo que llegue después va a quedar marcado como “${MARCA_TARDIA}”. No se puede reabrir.`
}

// ===== Partes diarios (la sección de Reportes: un renglón por día con movimiento) =====

// "Viernes 12/12/2026": en un período largo hace falta el año (y nunca lleva "Hoy · ")
export function tituloDelParte(fecha) {
  const titulo = tituloDelDia(fecha, null)
  return titulo ? `${titulo}/${fecha.slice(0, 4)}` : ''
}

// "Abierto", "Cerrado automático" o "Cerrado por Carlos Pérez" (la hora se ve en la página del día)
export function estadoDelParte(parte) {
  if (!parte?.cerrado) return 'Abierto'
  if (parte.forma === 'AUTOMATICO') return 'Cerrado automático'
  return parte.cerradoPor ? `Cerrado por ${parte.cerradoPor}` : 'Cerrado'
}

// "1 llegó después del cierre" / "3 llegaron después del cierre". null si no hubo.
export function textoDeTardias(cantidad) {
  const n = Number(cantidad)
  if (!(n > 0)) return null
  return n === 1 ? '1 llegó después del cierre' : `${n} llegaron después del cierre`
}

// "Ajustes: +$ 3.000". null si no hay (o si el día sigue abierto: ajustesPosteriores viene null).
export function textoDeAjustesDelParte(parte) {
  const ajustes = Number(parte?.ajustesPosteriores)
  if (parte?.ajustesPosteriores == null || !Number.isFinite(ajustes) || ajustes === 0) return null
  return `Ajustes: ${formatearDiferencia(ajustes)}`
}

// Del más nuevo al más viejo (el backend ya los manda así, pero no dependemos de eso)
export function ordenarPartes(partes = []) {
  return [...partes].sort((a, b) => b.fecha.localeCompare(a.fecha))
}

// La suma de una lista de extras, redondeada a centavos (0,1 + 0,2 no tiene que dar 0,30000000000000004)
export function sumaDeExtras(extras = []) {
  const centavos = extras.reduce((total, extra) => total + Math.round(Number(extra.monto) * 100), 0)
  return centavos / 100
}

// La lista del capataz: sus extras sin enviar (los del cuaderno del celular) arriba de todo y marcados "sinEnviar",
// y después los que ya están en el servidor. Los sin enviar todavía no tienen número (id null).
export function extrasDelCapataz(extras = [], cola = []) {
  const sinEnviar = gastosExtraSinEnviar(cola).map((operacion) => ({
    id: null, claveLocal: operacion.operacionId, concepto: operacion.concepto, monto: operacion.monto,
    cargadoPor: operacion.usuarioNombre, creadoEn: operacion.creadaEn, tardio: false, sinEnviar: true,
  }))
  return [...sinEnviar, ...extras]
}

// Revisa el pop-up de "+ Gasto extra". Devuelve { errores: { concepto?, monto? }, valido, valores: { concepto, monto } }
// con los mismos textos que el backend. El monto se escribe como en el pop-up de finalizar una OT
// ("1500" o "1500,50", hasta 2 decimales): se reusa validarGasto de utils/cierreOrden.js.
export function validarGastoExtra({ concepto, monto } = {}) {
  const errores = {}
  const limpio = String(concepto ?? '').trim()
  if (!limpio) errores.concepto = 'El concepto es obligatorio'
  else if (limpio.length > MAX_CONCEPTO) errores.concepto = 'El concepto admite hasta 120 caracteres'

  const { valor, error } = validarGasto(monto)
  const escrito = String(monto ?? '').trim()
  if (!escrito) errores.monto = 'El monto es obligatorio'
  else if (escrito.startsWith('-')) errores.monto = 'El monto tiene que ser mayor a 0'
  else if (error) errores.monto = error
  else if (!(valor > 0)) errores.monto = 'El monto tiene que ser mayor a 0'

  return { errores, valido: Object.keys(errores).length === 0, valores: { concepto: limpio, monto: valor } }
}
