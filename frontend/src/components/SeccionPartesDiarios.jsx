import { useEffect, useState } from 'react'
import { obtenerPartesDiarios } from '../api/gastoDiario'
import { formatearPesos } from '../utils/cierreOrden'
import {
  estadoDelParte, ordenarPartes, textoDeAjustesDelParte, textoDeTardias, tituloDelParte,
} from '../utils/gastoDiario'
import { parametrosReporte } from '../utils/reportes'
import Icono from './Icono'
import '../estilos-gasto-diario.css' // la pastilla "llegó después del cierre" es la misma de la página del día

// Sección "Partes diarios" de Reportes: un renglón por día con movimiento del período que ya eligió la página
// (el mismo SelectorPeriodo de arriba). Muestra si el día está abierto o cerrado, el total y si algo llegó después del cierre.
// Tocar un día abre su caja (Gasto del día). El CSV se baja con los otros botones de descarga de la página.
// Props: periodo (el de la página, ya válido), onAbrirDia(fecha)
function SeccionPartesDiarios({ periodo, onAbrirDia }) {
  const consulta = parametrosReporte(periodo, { conGranularidad: false }).toString()
  const [partes, setPartes] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [vez, setVez] = useState(0)

  useEffect(() => {
    let vigente = true
    obtenerPartesDiarios(new URLSearchParams(consulta))
      .then((datos) => {
        if (!vigente) return
        setPartes(ordenarPartes(datos))
        setError('')
      })
      .catch((e) => {
        if (!vigente) return
        console.error(e)
        setError(e.estado === 400 ? e.message : 'No pudimos cargar los partes diarios. Revisá la conexión e intentá nuevamente.')
      })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false } // si se cambia el período antes de que llegue la respuesta, se ignora
  }, [consulta, vez])

  // Al cambiar el período se vuelve a mostrar "Cargando" (se ajusta durante el render, sin efecto de más)
  const [consultaVista, setConsultaVista] = useState(consulta)
  if (consultaVista !== consulta) {
    setConsultaVista(consulta)
    setCargando(true)
    setError('')
  }

  function reintentar() {
    setCargando(true)
    setError('')
    setVez((v) => v + 1)
  }

  return (
    <section className="panel panel-reporte seccion-partes" aria-labelledby="titulo-partes-diarios" aria-busy={cargando}>
      <div className="panel-encabezado">
        <div>
          <h2 id="titulo-partes-diarios">Partes diarios</h2>
          <p>Lo gastado cada día (trabajos finalizados y gastos extra) y si el día ya se cerró. Tocá un día para ver su detalle.</p>
        </div>
      </div>

      {error && (
        <div className="mensaje mensaje-error mensaje-tablero" role="alert">
          <div><strong>No se pudo completar la operación</strong><p>{error}</p></div>
          <button type="button" className="boton boton-secundario" onClick={reintentar}>Volver a cargar</button>
        </div>
      )}

      {cargando ? (
        <div className="estado-listado" role="status">
          <span className="indicador-carga" aria-hidden="true" />
          <p>Cargando los partes…</p>
        </div>
      ) : !error && partes && (partes.length === 0 ? (
        <div className="estado-listado estado-vacio">
          <span className="icono-vacio"><Icono nombre="caja" /></span>
          <h3>No hay movimientos en este período.</h3>
        </div>
      ) : (
        <ul className="partes-lista">
          {partes.map((parte) => {
            const tardias = textoDeTardias(parte.cantidadTardias)
            const ajustes = textoDeAjustesDelParte(parte)
            return (
              <li key={parte.fecha}>
                <button type="button" className="parte-fila" onClick={() => onAbrirDia(parte.fecha)}
                  aria-label={`Ver el gasto del ${tituloDelParte(parte.fecha)}: ${formatearPesos(parte.total)}`}>
                  <span className="parte-dia">
                    <strong>{tituloDelParte(parte.fecha)}</strong>
                    <span className={parte.cerrado ? 'parte-estado parte-estado-cerrado' : 'parte-estado'}>{estadoDelParte(parte)}</span>
                  </span>
                  <span className="parte-avisos">
                    <span>{parte.cantidadOrdenes} {parte.cantidadOrdenes === 1 ? 'trabajo' : 'trabajos'}</span>
                    {tardias && <span className="gasto-marca-tardia"><Icono nombre="atencion" />{tardias}</span>}
                    {ajustes && <span>{ajustes}</span>}
                  </span>
                  <span className="parte-total">{formatearPesos(parte.total)}</span>
                </button>
              </li>
            )
          })}
        </ul>
      ))}
    </section>
  )
}

export default SeccionPartesDiarios
