import { useEffect, useState } from 'react'
import { borrarGastoExtra, cerrarDia, crearGastoExtra, obtenerGastoDiario } from '../api/gastoDiario'
import GastoDiarioCapataz from '../components/GastoDiarioCapataz'
import Icono from '../components/Icono'
import PopUpGastoExtra from '../components/PopUpGastoExtra'
import PastillaTipoTrabajo from '../components/PastillaTipoTrabajo'
import PopUpConfirmarGasto from '../components/PopUpConfirmarGasto'
import { useSesion } from '../context/useSesion'
import { formatearPesos } from '../utils/cierreOrden'
import {
  MARCA_TARDIA, diaAnterior, diaSiguiente, hoyEnArgentina, puedeCerrarElDia, puedeIrAlSiguiente, textoDeAjustes,
  textoDeCierre, textoDelEstado, textoDelGastoDeOrden, tituloDelDia,
} from '../utils/gastoDiario'
import { aspectoDelTipo } from '../utils/historia'
import { puedeCargarGastoExtra, puedeCerrarDia, puedeVerCajaCompleta } from '../utils/permisos'
import '../estilos-gasto-diario.css'

// La caja del día: las OT finalizadas ese día + los gastos extra (la nafta del camión, etc.), con el total.
// Se cierra sola a las 00:00 o a mano (solo el encargado). Las reglas y los textos están en utils/gastoDiario.js.
// params.fecha ("AAAA-MM-DD", opcional): abre ese día (lo usa Reportes). Sin fecha, abre hoy.
// Esta es la vista del encargado; el capataz ve GastoDiarioCapataz (solo sus extras de hoy, también sin señal).
function PaginaGastoDiario({ params = {} }) {
  const { usuario } = useSesion()
  const [hoy] = useState(() => hoyEnArgentina())
  const [fecha, setFecha] = useState(() => (diaAnterior(params.fecha) ? params.fecha : hoy))
  const [version, setVersion] = useState(0) // sube para volver a pedir el mismo día
  const [dia, setDia] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [popUp, setPopUp] = useState(null) // { tipo: 'cerrar' } o { tipo: 'borrar', extra }
  const [enviando, setEnviando] = useState(false)
  const [errorPopUp, setErrorPopUp] = useState('')

  const esEncargado = puedeVerCajaCompleta(usuario)

  useEffect(() => {
    if (!esEncargado) return
    let vigente = true
    obtenerGastoDiario(fecha)
      .then((datos) => {
        if (!vigente) return
        setDia(datos)
        setError('')
      })
      .catch((e) => {
        if (!vigente) return
        console.error(e)
        setError(e.message || 'No pudimos cargar el gasto del día. Revisá la conexión e intentá nuevamente.')
      })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false } // si se cambia de día antes de que termine, se ignora la respuesta vieja
  }, [fecha, version, esEncargado])

  function irAlDia(nuevo) {
    if (!nuevo) return
    setCargando(true)
    setError('')
    setFecha(nuevo)
  }

  function recargar() {
    setCargando(true)
    setError('')
    setVersion((v) => v + 1)
  }

  function cerrarPopUp() {
    setPopUp(null)
    setErrorPopUp('')
  }

  // El encargado carga en el día que está mirando (POST con la fecha). Sin señal no se anota en el cuaderno:
  // el cuaderno guarda solo "hoy" y el encargado trabaja desde la compu, así que se avisa y se puede reintentar.
  async function cargarExtra({ concepto, monto }) {
    setEnviando(true)
    setErrorPopUp('')
    try {
      await crearGastoExtra({ concepto, monto, fecha })
      cerrarPopUp()
      recargar()
    } catch (e) {
      setErrorPopUp(e.estado ? e.message : 'No hay conexión con el servidor. Revisá la señal e intentá nuevamente.')
    } finally {
      setEnviando(false)
    }
  }

  async function confirmar() {
    setEnviando(true)
    setErrorPopUp('')
    try {
      if (popUp.tipo === 'cerrar') await cerrarDia(fecha)
      else await borrarGastoExtra(popUp.extra.id)
      cerrarPopUp()
      recargar()
    } catch (e) {
      setErrorPopUp(e.message || 'No se pudo completar la operación. Intentá nuevamente.')
    } finally {
      setEnviando(false)
    }
  }

  // El capataz tiene su propio modo: solo sus extras de hoy (components/GastoDiarioCapataz.jsx)
  if (!esEncargado) return <GastoDiarioCapataz />

  const ordenes = dia?.ordenes ?? []
  const extras = dia?.extras ?? []
  const ajustes = dia ? textoDeAjustes(dia) : null
  const puedeCerrar = puedeCerrarDia(usuario) && puedeCerrarElDia(dia, hoy)

  return (
    <>
      <div className="encabezado-pagina">
        <p className="sobre-titulo">CAJA DEL DÍA</p>
        <h1>Gasto del día</h1>
        <p>Lo gastado en los trabajos finalizados ese día, más los gastos extra que no son de ningún trabajo.</p>
      </div>

      <section className="panel listado gasto-dia" aria-labelledby="titulo-gasto-dia" aria-busy={cargando}>
        <div className="gasto-dia-cabecera">
          <div className="gasto-dia-navegacion">
            <button type="button" className="boton boton-secundario gasto-dia-flecha" aria-label="Día anterior"
              onClick={() => irAlDia(diaAnterior(fecha))}>
              <Icono nombre="anterior" />
            </button>
            <h2 id="titulo-gasto-dia">{tituloDelDia(fecha, hoy)}</h2>
            <button type="button" className="boton boton-secundario gasto-dia-flecha" aria-label="Día siguiente"
              disabled={!puedeIrAlSiguiente(fecha, hoy)} onClick={() => irAlDia(diaSiguiente(fecha))}>
              <Icono nombre="siguiente" />
            </button>
          </div>
          {dia && !cargando && !error && (
            <p className={dia.cerrado ? 'gasto-dia-estado gasto-dia-estado-cerrado' : 'gasto-dia-estado'} role="status">
              {textoDelEstado(dia, hoy)}
            </p>
          )}
        </div>

        {error && (
          <div className="mensaje mensaje-error" role="alert">
            <div><strong>No se pudo cargar el día</strong><p>{error}</p></div>
            <button type="button" className="boton boton-secundario" onClick={recargar}>Volver a cargar</button>
          </div>
        )}

        {cargando ? (
          <div className="estado-listado" role="status">
            <span className="indicador-carga" aria-hidden="true" />
            <p>Cargando el día…</p>
          </div>
        ) : dia && !error && (
          <>
            <div className="gasto-dia-bloque">
              <h3>Trabajos finalizados <span className="contador">{ordenes.length}</span></h3>
              {ordenes.length === 0 ? (
                <p className="gasto-dia-vacio">No se finalizó ningún trabajo este día.</p>
              ) : (
                <ul className="gasto-dia-lista">
                  {ordenes.map((orden) => (
                    <li key={orden.id} className={`gasto-fila ${aspectoDelTipo(orden.tipoTrabajo).clase}`}>
                      <div className="gasto-fila-datos">
                        <span className="gasto-fila-titulo">
                          <strong>#{orden.id}</strong> {orden.lugarNombre}
                        </span>
                        <span className="gasto-fila-detalle">
                          <PastillaTipoTrabajo tipo={orden.tipoTrabajo} />
                          {orden.cuadrilla && <span>{orden.cuadrilla}</span>}
                        </span>
                        {orden.tardia && <span className="gasto-marca-tardia"><Icono nombre="atencion" />{MARCA_TARDIA}</span>}
                      </div>
                      <span className={orden.gastoInformado ? 'gasto-fila-monto' : 'gasto-fila-monto gasto-fila-sin-monto'}>
                        {textoDelGastoDeOrden(orden)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="gasto-dia-bloque">
              <div className="gasto-dia-bloque-encabezado">
                <h3>Gastos extra <span className="contador">{extras.length}</span></h3>
                {puedeCargarGastoExtra(usuario) && (
                  <button type="button" className="boton boton-primario"
                    onClick={() => { setErrorPopUp(''); setPopUp({ tipo: 'cargar' }) }}>
                    <Icono nombre="agregar" />Gasto extra
                  </button>
                )}
              </div>
              {extras.length === 0 ? (
                <p className="gasto-dia-vacio">No se cargaron gastos extra este día.</p>
              ) : (
                <ul className="gasto-dia-lista">
                  {extras.map((extra) => (
                    <li key={extra.id} className="gasto-fila gasto-fila-extra">
                      <div className="gasto-fila-datos">
                        <span className="gasto-fila-titulo">{extra.concepto}</span>
                        <span className="gasto-fila-detalle"><span>Cargó {extra.cargadoPor}</span></span>
                        {extra.tardio && <span className="gasto-marca-tardia"><Icono nombre="atencion" />{MARCA_TARDIA}</span>}
                      </div>
                      <span className="gasto-fila-monto">{formatearPesos(extra.monto)}</span>
                      <button type="button" className="boton boton-secundario gasto-fila-borrar"
                        aria-label={`Borrar el gasto extra ${extra.concepto}`}
                        onClick={() => { setErrorPopUp(''); setPopUp({ tipo: 'borrar', extra }) }}>
                        <Icono nombre="borrar" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="gasto-dia-total">
              <div>
                <p className="gasto-dia-total-etiqueta">Total del día</p>
                <p className="gasto-dia-total-monto" aria-label={`Total del día: ${formatearPesos(dia.total)}`}>{formatearPesos(dia.total)}</p>
                {ajustes && <p className="gasto-dia-ajustes">{ajustes}</p>}
              </div>
              {puedeCerrar && (
                <button type="button" className="boton-formulario boton-formulario--ajustes"
                  onClick={() => { setErrorPopUp(''); setPopUp({ tipo: 'cerrar' }) }}>
                  <Icono nombre="guardar" />Cerrar el día
                </button>
              )}
            </div>
          </>
        )}
      </section>

      {popUp?.tipo === 'cerrar' && (
        <PopUpConfirmarGasto tipo="ajustes" icono="guardar" etiqueta="Cierre del día" titulo={`¿Cerrar ${tituloDelDia(fecha, hoy)}?`}
          texto={textoDeCierre(dia, hoy)} textoBoton="Sí, cerrar el día" textoOcupado="Cerrando…"
          enviando={enviando} error={errorPopUp} onConfirmar={confirmar} onCerrar={cerrarPopUp} />
      )}
      {popUp?.tipo === 'cargar' && (
        <PopUpGastoExtra titulo={tituloDelDia(fecha, hoy)} diaCerrado={dia?.cerrado === true}
          enviando={enviando} error={errorPopUp} onGuardar={cargarExtra} onCerrar={cerrarPopUp} />
      )}
      {popUp?.tipo === 'borrar' && (
        <PopUpConfirmarGasto tipo="cancelar" icono="borrar" etiqueta="Gasto extra" titulo="¿Borrar este gasto extra?"
          texto={`${popUp.extra.concepto} · ${formatearPesos(popUp.extra.monto)}. El total del día se actualiza.`}
          textoBoton="Sí, borrar" textoOcupado="Borrando…"
          enviando={enviando} error={errorPopUp} onConfirmar={confirmar} onCerrar={cerrarPopUp} />
      )}
    </>
  )
}

export default PaginaGastoDiario
