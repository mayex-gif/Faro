import test from 'node:test'
import assert from 'node:assert/strict'
import { aspectoDelTipo, datosDelCierre, marcaDelEvento } from '../src/utils/historia.js'
import { TIPOS_TRABAJO } from '../src/utils/ordenesTrabajo.js'
import { formatearPesos } from '../src/utils/cierreOrden.js'

// Solo datos en memoria, con la misma forma que devuelve GET /api/infraestructura/{id}/historia.
// Se congelan para que los tests prueben también que las funciones no tocan lo que reciben.
function evento(cambios = {}) {
  return Object.freeze({
    fecha: '2026-10-07T18:45:10.5', tipo: 'CAMBIO_ESTADO', ordenId: 12, ordenDescripcion: 'Podar el fresno',
    tipoTrabajo: 'PODA', origen: null, prioridad: null,
    estadoAnterior: 'En curso', estadoNuevo: 'Finalizada', estadoNuevoColor: '#22633E', cierre: true, cuadrilla: null,
    ...cambios,
  })
}

const cancelada = () => evento({ estadoNuevo: 'Cancelada', estadoNuevoColor: '#B3261E' })
const enCurso = () => evento({ estadoAnterior: 'Pendiente', estadoNuevo: 'En curso', estadoNuevoColor: '#9A4A12', cierre: false })

// ===================== aspectoDelTipo =====================

const CLASES_ESPERADAS = {
  CORTE_DE_PASTO: 'tipo-pasto',
  PODA: 'tipo-poda',
  ALUMBRADO: 'tipo-alumbrado',
  LIMPIEZA: 'tipo-limpieza',
  PINTURA: 'tipo-pintura',
  BACHEO: 'tipo-bacheo',
  OTRO: 'tipo-otro',
}

test('cada tipo de trabajo tiene su clase, y la etiqueta y el ícono salen de TIPOS_TRABAJO', () => {
  assert.equal(TIPOS_TRABAJO.length, 7)
  for (const tipo of TIPOS_TRABAJO) {
    assert.deepEqual(
      aspectoDelTipo(tipo.valor),
      { clase: CLASES_ESPERADAS[tipo.valor], etiqueta: tipo.etiqueta, icono: tipo.icono },
      tipo.valor,
    )
  }
})

test('un tipo desconocido, null, undefined o vacío se muestra como "Otro"', () => {
  const otro = { clase: 'tipo-otro', etiqueta: 'Otro', icono: 'otro' }
  assert.deepEqual(aspectoDelTipo('ASFALTO'), otro)
  assert.deepEqual(aspectoDelTipo(null), otro)
  assert.deepEqual(aspectoDelTipo(undefined), otro)
  assert.deepEqual(aspectoDelTipo(''), otro)
})

test('aspectoDelTipo devuelve un objeto nuevo en cada llamada', () => {
  const primero = aspectoDelTipo('PODA')
  primero.clase = 'cambiada'
  assert.equal(aspectoDelTipo('PODA').clase, 'tipo-poda')
  assert.notEqual(aspectoDelTipo('PODA'), aspectoDelTipo('PODA'))
  assert.notEqual(aspectoDelTipo(null), aspectoDelTipo(null))
})

// ===================== marcaDelEvento =====================

test('la creación de la orden se marca con el ícono de agregar', () => {
  assert.deepEqual(
    marcaDelEvento(evento({ tipo: 'ORDEN_CREADA', estadoNuevo: null, estadoNuevoColor: null, cierre: false })),
    { icono: 'agregar', clase: 'marca-creada', texto: 'Orden creada', color: null },
  )
})

test('asignar y reasignar la cuadrilla comparten ícono pero cada una tiene su texto', () => {
  const base = { estadoNuevo: 'En curso', estadoNuevoColor: '#9A4A12', cierre: false, cuadrilla: 'Cuadrilla Verde' }
  assert.deepEqual(
    marcaDelEvento(evento({ ...base, tipo: 'CUADRILLA_ASIGNADA' })),
    { icono: 'cuadrilla', clase: 'marca-cuadrilla', texto: 'Cuadrilla asignada', color: null },
  )
  assert.deepEqual(
    marcaDelEvento(evento({ ...base, tipo: 'CUADRILLA_REASIGNADA' })),
    { icono: 'cuadrilla', clase: 'marca-cuadrilla', texto: 'Cuadrilla reasignada', color: null },
  )
})

test('un cierre "Finalizada" se marca como finalizada', () => {
  assert.deepEqual(
    marcaDelEvento(evento()),
    { icono: 'finalizar', clase: 'marca-finalizada', texto: 'Orden finalizada', color: null },
  )
})

test('un cierre "Cancelada" se marca como cancelada', () => {
  assert.deepEqual(
    marcaDelEvento(cancelada()),
    { icono: 'cerrar', clase: 'marca-cancelada', texto: 'Orden cancelada', color: null },
  )
})

test('un estado de cierre "cancelada por el vecino" (en minúscula) sigue siendo una cancelación', () => {
  const marca = marcaDelEvento(evento({ estadoNuevo: 'cancelada por el vecino' }))
  assert.equal(marca.clase, 'marca-cancelada')
  assert.equal(marca.icono, 'cerrar')
})

test('un estado que NO cierra la orden, aunque empiece con "Cancel", no se marca como cancelado', () => {
  const marca = marcaDelEvento(evento({ estadoNuevo: 'Cancelación pendiente', estadoNuevoColor: '#B35C00', cierre: false }))
  assert.deepEqual(marca, {
    icono: 'historia', clase: 'marca-estado', texto: 'Cambio de estado a Cancelación pendiente', color: '#B35C00',
  })
})

test('un cambio de estado común lleva el color del estado nuevo', () => {
  assert.deepEqual(
    marcaDelEvento(enCurso()),
    { icono: 'historia', clase: 'marca-estado', texto: 'Cambio de estado a En curso', color: '#9A4A12' },
  )
})

test('un cambio de estado sin nombre ni color queda con texto genérico y color null', () => {
  assert.deepEqual(
    marcaDelEvento(evento({ estadoNuevo: null, estadoNuevoColor: undefined, cierre: false })),
    { icono: 'historia', clase: 'marca-estado', texto: 'Cambio de estado', color: null },
  )
})

test('un tipo de evento desconocido, o sin evento, se marca como "Evento" y no rompe', () => {
  const generica = { icono: 'historia', clase: 'marca-estado', texto: 'Evento', color: null }
  assert.deepEqual(marcaDelEvento(evento({ tipo: 'ALGO_NUEVO' })), generica)
  assert.deepEqual(marcaDelEvento(null), generica)
  assert.deepEqual(marcaDelEvento(undefined), generica)
})

test('SEGURIDAD: una cancelación nunca se muestra como finalizada, ni una finalización como cancelada', () => {
  const marcaCancelada = marcaDelEvento(cancelada())
  assert.notEqual(marcaCancelada.icono, 'finalizar')
  assert.notEqual(marcaCancelada.clase, 'marca-finalizada')
  assert.notEqual(marcaCancelada.texto, 'Orden finalizada')

  const marcaFinalizada = marcaDelEvento(evento())
  assert.notEqual(marcaFinalizada.icono, 'cerrar')
  assert.notEqual(marcaFinalizada.clase, 'marca-cancelada')
  assert.notEqual(marcaFinalizada.texto, 'Orden cancelada')
})

test('RIESGO CONOCIDO: un estado de cierre renombrado "Anulada" se ve como finalizado', () => {
  // Es a propósito: el historial usa la misma regla que el resto de la app (un cierre que no empieza con "cancel"
  // es una finalización). Si alguien renombra "Cancelada" a otra cosa, acá se vería como Finalizada.
  // Está documentado en diseno/historial/PLAN.md; este test avisa si la regla cambia sin que nadie se entere.
  const marca = marcaDelEvento(evento({ estadoNuevo: 'Anulada' }))
  assert.equal(marca.clase, 'marca-finalizada')
  assert.equal(marca.icono, 'finalizar')
})

// ===================== datosDelCierre =====================

test('el cierre con todos los datos trae Lugar, Gasto y Trabajo, en ese orden', () => {
  const datos = datosDelCierre(evento({
    lugarFunciona: true, gastoReal: 15000, montoAproximado: 20000, minutosDeEspera: 90, minutosDeTrabajo: 135,
  }))
  assert.deepEqual(datos, [
    { titulo: 'Lugar', valor: 'Funciona', nota: null },
    { titulo: 'Gasto', valor: formatearPesos(15000), nota: `${formatearPesos(5000)} menos de lo declarado` },
    { titulo: 'Trabajo', valor: '2 h 15 min', nota: 'Esperó 1 h 30 min para atenderse' },
  ])
})

test('SEGURIDAD: si el lugar sigue fuera de servicio, nunca se dice que funciona', () => {
  const datos = datosDelCierre(evento({ lugarFunciona: false }))
  assert.deepEqual(datos, [{ titulo: 'Lugar', valor: 'Sigue fuera de servicio', nota: null }])
  assert.ok(datos.every((dato) => !dato.valor.includes('Funciona') && !(dato.nota ?? '').includes('Funciona')))
})

test('un gasto de cero es un dato válido y se muestra', () => {
  const datos = datosDelCierre(evento({ gastoReal: 0 }))
  assert.equal(datos.length, 1)
  assert.equal(datos[0].titulo, 'Gasto')
  assert.equal(datos[0].valor, formatearPesos(0))
})

test('el gasto dice cuánto más, cuánto menos o si es igual a lo declarado', () => {
  assert.equal(
    datosDelCierre(evento({ gastoReal: 23000, montoAproximado: 20000 }))[0].nota,
    `${formatearPesos(3000)} más de lo declarado`,
  )
  assert.equal(
    datosDelCierre(evento({ gastoReal: 15000, montoAproximado: 20000 }))[0].nota,
    `${formatearPesos(5000)} menos de lo declarado`,
  )
  assert.equal(
    datosDelCierre(evento({ gastoReal: 20000, montoAproximado: 20000 }))[0].nota,
    'Igual a lo declarado',
  )
})

test('un gasto de cero contra un monto declarado dice cuánto menos fue', () => {
  assert.equal(
    datosDelCierre(evento({ gastoReal: 0, montoAproximado: 5000 }))[0].nota,
    `${formatearPesos(5000)} menos de lo declarado`,
  )
})

test('el gasto sin monto declarado no trae nota', () => {
  assert.deepEqual(
    datosDelCierre(evento({ gastoReal: 15000, montoAproximado: null })),
    [{ titulo: 'Gasto', valor: formatearPesos(15000), nota: null }],
  )
  assert.equal(datosDelCierre(evento({ gastoReal: 15000 }))[0].nota, null)
})

test('un trabajo de cero minutos dice "menos de un minuto"', () => {
  assert.deepEqual(
    datosDelCierre(evento({ minutosDeTrabajo: 0 })),
    [{ titulo: 'Trabajo', valor: 'menos de un minuto', nota: null }],
  )
})

test('el trabajo sin espera no trae nota', () => {
  assert.deepEqual(
    datosDelCierre(evento({ minutosDeTrabajo: 45, minutosDeEspera: null })),
    [{ titulo: 'Trabajo', valor: '45 min', nota: null }],
  )
})

test('si solo viene la espera, el dato se titula "Espera"', () => {
  assert.deepEqual(
    datosDelCierre(evento({ minutosDeEspera: 30, minutosDeTrabajo: null })),
    [{ titulo: 'Espera', valor: '30 min', nota: null }],
  )
})

test('un cierre sin ningún dato no trae nada', () => {
  assert.deepEqual(datosDelCierre(evento()), [])
  assert.deepEqual(
    datosDelCierre(evento({ lugarFunciona: null, gastoReal: null, minutosDeEspera: null, minutosDeTrabajo: null })),
    [],
  )
})

test('una cancelación no muestra el bloque de cierre, aunque traiga datos', () => {
  assert.deepEqual(
    datosDelCierre({ ...cancelada(), lugarFunciona: true, gastoReal: 15000, minutosDeEspera: 10, minutosDeTrabajo: 20 }),
    [],
  )
})

test('un cambio de estado que no cierra la orden no muestra el bloque de cierre', () => {
  assert.deepEqual(datosDelCierre({ ...enCurso(), lugarFunciona: true, gastoReal: 15000, minutosDeTrabajo: 20 }), [])
})

test('la creación de la orden no muestra el bloque de cierre', () => {
  assert.deepEqual(
    datosDelCierre(evento({ tipo: 'ORDEN_CREADA', cierre: false, estadoNuevo: null, gastoReal: 15000 })),
    [],
  )
})

test('sin evento, el bloque de cierre es vacío y no rompe', () => {
  assert.deepEqual(datosDelCierre(null), [])
  assert.deepEqual(datosDelCierre(undefined), [])
})
