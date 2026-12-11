// Textos y agrupaciones de la Ficha Histórica del Lugar.
// Son funciones puras: reciben los datos del backend y devuelven lo que se muestra. No tocan la pantalla.
import { ORIGENES, PRIORIDADES, TIPOS_TRABAJO, etiqueta } from './ordenesTrabajo.js'
import { diferenciaDeGasto, esCancelacion, esFinalizacion, formatearPesos } from './cierreOrden.js'

// Los tipos de lugar, con el texto que ve el usuario
const NOMBRES_TIPO_LUGAR = {
  ESPACIO_VERDE: 'Lugar',
  CALLE: 'Calle',
  LUMINARIA: 'Luminaria',
}

export function nombreTipoLugar(tipo) {
  return NOMBRES_TIPO_LUGAR[tipo] ?? tipo
}

// "1 orden" / "3 órdenes": elige singular o plural según la cantidad
export function contar(cantidad, singular, plural) {
  return `${cantidad} ${cantidad === 1 ? singular : plural}`
}

// Título corto de cada evento de la línea de tiempo
export function tituloEvento(evento) {
  switch (evento.tipo) {
    case 'ORDEN_CREADA':
      return 'Se registró la orden'
    case 'CUADRILLA_ASIGNADA':
      return `Se asignó a ${evento.cuadrilla}`
    case 'CUADRILLA_REASIGNADA':
      return `Se reasignó a ${evento.cuadrilla}`
    case 'CAMBIO_ESTADO':
      return `Pasó a ${evento.estadoNuevo}`
    default:
      return 'Evento'
  }
}

// Detalle de cada evento: qué datos tenía la orden al crearse, qué cuadrilla la tenía antes
// (en una reasignación), o de qué estado a qué estado pasó
export function detalleEvento(evento) {
  if (evento.tipo === 'ORDEN_CREADA') {
    return [
      etiqueta(TIPOS_TRABAJO, evento.tipoTrabajo),
      etiqueta(ORIGENES, evento.origen),
      `Prioridad ${etiqueta(PRIORIDADES, evento.prioridad).toLowerCase()}`,
    ].join(' · ')
  }
  // En una reasignación el estado no cambia (sería "De En curso a En curso"): lo que importa es quién la tenía
  if (evento.tipo === 'CUADRILLA_REASIGNADA') {
    return evento.cuadrillaAnterior ? `Antes la tenía ${evento.cuadrillaAnterior}` : ''
  }
  if (evento.estadoAnterior && evento.estadoNuevo) {
    return `De ${evento.estadoAnterior} a ${evento.estadoNuevo}`
  }
  return ''
}

// Cuánto se gastó al finalizar, comparado con lo declarado al crear la OT:
// "Se gastó $ 15.000 ($ 5.000 menos de lo declarado)", "Se gastó $ 23.000 ($ 3.000 más de lo declarado)",
// "Se gastó $ 20.000 (lo mismo que se declaró)" o, sin monto declarado, "Se gastó $ 15.000".
export function textoGastoDelEvento(gastoReal, montoAproximado) {
  if (gastoReal == null) return ''
  const gastado = `Se gastó ${formatearPesos(gastoReal)}`
  const diferencia = diferenciaDeGasto(gastoReal, montoAproximado)
  if (diferencia == null) return gastado
  if (diferencia === 0) return `${gastado} (lo mismo que se declaró)`
  const cuanto = formatearPesos(Math.abs(diferencia))
  return `${gastado} (${cuanto} ${diferencia < 0 ? 'menos' : 'más'} de lo declarado)`
}

// Pasa minutos a un texto corto para mostrar: "menos de un minuto", "45 min", "2 h 15 min", "3 días 4 h".
// Devuelve null (no cadena vacía) si el dato no sirve (null, undefined, negativo, no numérico),
// así quien la usa puede distinguir "no hay dato" y no mostrar nada. Los decimales se truncan.
export function duracionLegible(minutos) {
  if (typeof minutos !== 'number' || !Number.isFinite(minutos) || minutos < 0) return null
  const total = Math.floor(minutos)
  if (total < 1) return 'menos de un minuto'
  if (total < 60) return `${total} min`
  if (total < 1440) {
    const horas = Math.floor(total / 60)
    const resto = total % 60
    return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`
  }
  const dias = Math.floor(total / 1440)
  const horas = Math.floor((total % 1440) / 60)
  const textoDias = dias === 1 ? '1 día' : `${dias} días`
  return horas === 0 ? textoDias : `${textoDias} ${horas} h`
}

// Lo que se marcó en el pop-up de "Finalizar" (solo en ese evento): si el lugar volvió a funcionar y cuánto se gastó,
// más dos tiempos que calcula el backend en el renglón de cierre.
// Ej: "El lugar volvió a funcionar · Se gastó $ 15.000 ($ 5.000 menos de lo declarado)". Vacío si no hay nada de eso.
// OJO: los dos tiempos NO son la "demora" de los reportes (planificado contra ejecutado, de CalculoDesvioService).
// Son tres números distintos; por eso estos textos evitan esa palabra y se distinguen entre sí:
//   minutosDeEspera  = desde que se registró la OT hasta que alguien empezó a trabajarla.
//   minutosDeTrabajo = desde que empezaron a trabajarla hasta que se finalizó (null si se canceló).
export function cierreDelEvento(evento) {
  if (evento?.tipo !== 'CAMBIO_ESTADO') return ''
  const partes = []
  if (evento.lugarFunciona === true) partes.push('El lugar volvió a funcionar')
  if (evento.lugarFunciona === false) partes.push('El lugar siguió fuera de servicio')
  if (evento.gastoReal != null) partes.push(textoGastoDelEvento(evento.gastoReal, evento.montoAproximado))
  const espera = duracionLegible(evento.minutosDeEspera)
  if (espera) partes.push(`Tardó ${espera} en atenderse`)
  const trabajo = duracionLegible(evento.minutosDeTrabajo)
  if (trabajo) partes.push(`El trabajo llevó ${trabajo}`)
  return partes.join(' · ')
}

// ---- Aspecto del historial con colores (ver diseno/historial/PLAN.md) ----

// Clase de color de cada tipo de trabajo. La etiqueta y el ícono salen de TIPOS_TRABAJO, para no repetirlos acá.
const CLASES_TIPO = {
  CORTE_DE_PASTO: 'tipo-pasto',
  PODA: 'tipo-poda',
  ALUMBRADO: 'tipo-alumbrado',
  LIMPIEZA: 'tipo-limpieza',
  PINTURA: 'tipo-pintura',
  BACHEO: 'tipo-bacheo',
  OTRO: 'tipo-otro',
}

// Cómo se ve el tipo de trabajo de una orden: { clase, etiqueta, icono }.
// Un tipo desconocido (o sin dato) se muestra como "Otro". Siempre devuelve un objeto nuevo.
export function aspectoDelTipo(tipoTrabajo) {
  const tipo = TIPOS_TRABAJO.find((opcion) => opcion.valor === tipoTrabajo)
    ?? TIPOS_TRABAJO.find((opcion) => opcion.valor === 'OTRO')
  // Si alguien suma un tipo a TIPOS_TRABAJO y se olvida de su clase acá, se pinta como "Otro" (y no queda class="undefined")
  return { clase: CLASES_TIPO[tipo.valor] ?? CLASES_TIPO.OTRO, etiqueta: tipo.etiqueta, icono: tipo.icono }
}

// Qué pasó en el evento: { icono, clase, texto, color }. El texto es para lectores de pantalla;
// el color solo viene en los cambios de estado comunes (el del estado nuevo).
// OJO: EventoHistoriaDTO no trae un dato que diga "finalizada" o "cancelada". Por eso se reusa la misma regla
// que el resto de la app (esCancelacion / esFinalizacion de cierreOrden.js), así el historial se comporta igual
// que los pop-ups de finalizar y cancelar, y si la regla cambia, cambia en un solo lugar. Ver PLAN.md.
export function marcaDelEvento(evento) {
  switch (evento?.tipo) {
    case 'ORDEN_CREADA':
      return { icono: 'agregar', clase: 'marca-creada', texto: 'Orden creada', color: null }
    case 'CUADRILLA_ASIGNADA':
      return { icono: 'cuadrilla', clase: 'marca-cuadrilla', texto: 'Cuadrilla asignada', color: null }
    case 'CUADRILLA_REASIGNADA':
      return { icono: 'cuadrilla', clase: 'marca-cuadrilla', texto: 'Cuadrilla reasignada', color: null }
    case 'CAMBIO_ESTADO': {
      const estado = { cierre: evento.cierre, nombre: evento.estadoNuevo }
      if (esCancelacion(estado)) return { icono: 'cerrar', clase: 'marca-cancelada', texto: 'Orden cancelada', color: null }
      if (esFinalizacion(estado)) return { icono: 'finalizar', clase: 'marca-finalizada', texto: 'Orden finalizada', color: null }
      return {
        icono: 'historia',
        clase: 'marca-estado',
        texto: evento.estadoNuevo ? `Cambio de estado a ${evento.estadoNuevo}` : 'Cambio de estado',
        color: evento.estadoNuevoColor ?? null,
      }
    }
    default:
      return { icono: 'historia', clase: 'marca-estado', texto: 'Evento', color: null }
  }
}

// Los datos grandes del cierre, solo en el evento que finaliza la orden: [{ titulo, valor, nota }].
// Solo viene lo que el backend mandó; vacío si no hay nada (o si el evento no es una finalización).
// OJO: un gasto de 0 es un dato válido ("$ 0"), por eso se pregunta por null y no por "si hay algo".
export function datosDelCierre(evento) {
  if (marcaDelEvento(evento).clase !== 'marca-finalizada') return []
  const datos = []
  if (evento.lugarFunciona === true) datos.push({ titulo: 'Lugar', valor: 'Funciona', nota: null })
  if (evento.lugarFunciona === false) datos.push({ titulo: 'Lugar', valor: 'Sigue fuera de servicio', nota: null })
  if (evento.gastoReal != null) {
    const diferencia = diferenciaDeGasto(evento.gastoReal, evento.montoAproximado)
    let nota = null
    if (diferencia === 0) nota = 'Igual a lo declarado'
    else if (diferencia > 0) nota = `${formatearPesos(diferencia)} más de lo declarado`
    else if (diferencia < 0) nota = `${formatearPesos(-diferencia)} menos de lo declarado`
    datos.push({ titulo: 'Gasto', valor: formatearPesos(evento.gastoReal), nota })
  }
  const trabajo = duracionLegible(evento.minutosDeTrabajo)
  const espera = duracionLegible(evento.minutosDeEspera)
  if (trabajo) {
    datos.push({ titulo: 'Trabajo', valor: trabajo, nota: espera ? `Esperó ${espera} para atenderse` : null })
  } else if (espera) {
    datos.push({ titulo: 'Espera', valor: espera, nota: null })
  }
  return datos
}

// Las opciones para filtrar la línea de tiempo por el estado de las órdenes
export const VISTAS_HISTORIA = [
  { valor: 'todas', etiqueta: 'Todos' },
  { valor: 'abiertas', etiqueta: 'Abiertos' },
  { valor: 'cerradas', etiqueta: 'Cerrados' },
]

// Deja solo los eventos de las órdenes abiertas o de las cerradas ("todas" no filtra).
// Una orden está cerrada si alguno de sus eventos la pasó a un estado de cierre (Finalizada, Cancelada):
// desde un estado de cierre no se puede salir, así que no hace falta mirar el orden de los eventos.
// (Una orden cerrada antes de que existiera la bitácora no tiene ese evento: se muestra como abierta.)
export function filtrarPorVista(eventos, vista) {
  if (vista === 'todas') return eventos
  const cerradas = new Set(eventos.filter((evento) => evento.cierre).map((evento) => evento.ordenId))
  return eventos.filter((evento) => (vista === 'cerradas') === cerradas.has(evento.ordenId))
}

// A qué orden le pasó: "OT #12 · Podar el fresno"
export function ordenDelEvento(evento) {
  return `OT #${evento.ordenId} · ${evento.ordenDescripcion}`
}

// "2026-10-07T19:04:12.82164" → "19:04"
export function horaEvento(fechaIso) {
  return fechaIso?.slice(11, 16) ?? ''
}

// "2026-10-07" → "7 de octubre de 2026"
export function nombreDia(dia) {
  const [anio, mes, numero] = dia.split('-').map(Number)
  return new Date(anio, mes - 1, numero).toLocaleDateString('es-AR', {
    day: 'numeric', month: 'long', year: 'numeric',
  })
}

// Agrupa los eventos por día, sin cambiar su orden (el backend ya los manda del más nuevo al más viejo).
// [{ dia: '2026-10-07', eventos: [...] }, { dia: '2026-10-06', eventos: [...] }]
export function agruparPorDia(eventos) {
  const grupos = []
  for (const evento of eventos) {
    const dia = evento.fecha.slice(0, 10)
    const ultimo = grupos.at(-1)
    if (ultimo?.dia === dia) {
      ultimo.eventos.push(evento)
    } else {
      grupos.push({ dia, eventos: [evento] })
    }
  }
  return grupos
}

// ---- Resumen de la historia en el panel del mapa (las últimas novedades del lugar) ----

// "2026-10-07T19:04:12" → "7/10"
export function fechaCorta(fechaIso) {
  const [, mes, dia] = (fechaIso ?? '').slice(0, 10).split('-').map(Number)
  return dia && mes ? `${dia}/${mes}` : ''
}

// Las últimas novedades del lugar (el backend ya manda los eventos del más nuevo al más viejo)
export function ultimasNovedades(eventos, cantidad = 3) {
  return eventos.slice(0, cantidad)
}

// Segunda línea de cada novedad: qué trabajo fue (o quién la tenía antes, en una reasignación) y cuándo.
// "Limpieza general de la plaza · 11/10", "Antes la tenía Cuadrilla Verde · 12/10"
export function lineaNovedad(evento) {
  const queFue = evento.tipo === 'CUADRILLA_REASIGNADA' && evento.cuadrillaAnterior
    ? `Antes la tenía ${evento.cuadrillaAnterior}`
    : evento.ordenDescripcion
  return [queFue, fechaCorta(evento.fecha)].filter(Boolean).join(' · ')
}
