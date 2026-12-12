import { useEffect, useState } from 'react'
import { borrarGastoExtra, obtenerMisExtras } from '../api/gastoDiario'
import { enviarOperacion } from '../api/sincronizacion'
import { useSesion } from '../context/useSesion'
import { useColaCambios, useCuandoSeEnvian } from '../hooks/useColaCambios'
import { guardarOperacion } from '../offline/cola'
import { CONFLICTO, GASTO_EXTRA, REINTENTAR, clasificarError, crearGastoExtra } from '../offline/datosCola'
import { formatearPesos } from '../utils/cierreOrden'
import { MARCA_TARDIA, extrasDelCapataz, hoyEnArgentina, sumaDeExtras, tituloDelDia } from '../utils/gastoDiario'
import AvisoCambiosPendientes from './AvisoCambiosPendientes'
import Icono from './Icono'
import PopUpConfirmarGasto from './PopUpConfirmarGasto'
import PopUpGastoExtra from './PopUpGastoExtra'
import '../estilos-gasto-diario.css'

// Gasto del día en modo CAPATAZ: solo SUS gastos extra de hoy y el botón "+ Gasto extra".
// No ve las OT de otras cuadrillas, ni el total del día, ni "Cerrar el día", ni otros días (el backend tampoco se los da).
// Un gasto cargado sin señal se anota en el cuaderno del celular (offline/datosCola.js) y se ve "Pendiente de enviar"
// hasta que llega: se manda con el mismo criterio que una OT nueva (FormularioOrden): primero al servidor y, solo si no
// hay señal o el servidor falla, al cuaderno con el MISMO número de comanda (si el primer envío había llegado, no se duplica).
function GastoDiarioCapataz() {
  const { usuario } = useSesion()
  const [hoy] = useState(() => hoyEnArgentina())
  const { cola, pendientes, conflictos } = useColaCambios(usuario)
  const [extras, setExtras] = useState([])
  const [version, setVersion] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [sinSenal, setSinSenal] = useState(false)
  const [aviso, setAviso] = useState('')
  const [popUp, setPopUp] = useState(null) // { tipo: 'cargar' } o { tipo: 'borrar', extra }
  const [enviando, setEnviando] = useState(false)
  const [errorPopUp, setErrorPopUp] = useState('')

  useEffect(() => {
    let vigente = true
    obtenerMisExtras()
      .then((datos) => {
        if (!vigente) return
        setExtras(datos)
        setError('')
        setSinSenal(false)
      })
      .catch((e) => {
        if (!vigente) return
        if (clasificarError(e) === REINTENTAR) {
          setSinSenal(true)
          setError('')
        } else {
          console.error(e)
          setError(e.message || 'No pudimos cargar tus gastos extra. Intentá nuevamente.')
        }
      })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [version])

  function recargar() {
    setCargando(true)
    setVersion((v) => v + 1)
  }

  // Cuando el cartero manda un gasto del cuaderno, se vuelve a pedir la lista (ya tiene su número)
  useCuandoSeEnvian({ pendientes, conflictos }, recargar)

  function cerrarPopUp() {
    setPopUp(null)
    setErrorPopUp('')
  }

  async function cargar(valores) {
    setEnviando(true)
    setErrorPopUp('')
    const operacion = crearGastoExtra(usuario, valores)
    try {
      if (navigator.onLine === false) throw new TypeError('Sin señal')
      await enviarOperacion(operacion)
      setAviso('Gasto extra cargado.')
      cerrarPopUp()
      recargar()
    } catch (e) {
      if (clasificarError(e) !== REINTENTAR) {
        setErrorPopUp(e.message || 'No se pudo guardar el gasto. Intentá nuevamente.')
        return
      }
      try {
        await guardarOperacion(operacion)
        setAviso('No hay señal: el gasto quedó guardado en este celular y se envía solo cuando vuelva la señal.')
        cerrarPopUp()
      } catch {
        setErrorPopUp('No hay señal y este navegador no permite guardar el gasto. Tus datos siguen acá: intentá de nuevo.')
      }
    } finally {
      setEnviando(false)
    }
  }

  async function borrar() {
    setEnviando(true)
    setErrorPopUp('')
    try {
      await borrarGastoExtra(popUp.extra.id)
      setAviso('Gasto extra borrado.')
      cerrarPopUp()
      recargar()
    } catch (e) {
      setErrorPopUp(e.message || 'No se pudo borrar el gasto. Intentá nuevamente.') // ej. 409: el día ya está cerrado
    } finally {
      setEnviando(false)
    }
  }

  const lista = extrasDelCapataz(extras, cola)
  // Los gastos que chocaron en el servidor se muestran en el cartel de revisión (AvisoCambiosPendientes), no en la lista
  const colaDeGastos = cola.filter((operacion) => operacion.tipo === GASTO_EXTRA && operacion.estado === CONFLICTO)

  return (
    <>
      <div className="encabezado-pagina">
        <p className="sobre-titulo">CAJA DEL DÍA</p>
        <h1>Gasto del día</h1>
        <p>Cargá los gastos que no son de ningún trabajo (por ejemplo, la nafta del camión). Se suman al gasto del día del corralón.</p>
      </div>

      <AvisoCambiosPendientes cola={colaDeGastos} />

      <section className="panel listado gasto-dia" aria-labelledby="titulo-gasto-dia" aria-busy={cargando}>
        <div className="gasto-dia-cabecera">
          <h2 id="titulo-gasto-dia" className="gasto-dia-titulo-solo">{tituloDelDia(hoy, hoy)}</h2>
        </div>

        <div className="gasto-dia-bloque">
          <div className="gasto-dia-bloque-encabezado">
            <h3>Tus gastos extra de hoy <span className="contador">{lista.length}</span></h3>
            <button type="button" className="boton boton-primario" onClick={() => { setErrorPopUp(''); setAviso(''); setPopUp({ tipo: 'cargar' }) }}>
              <Icono nombre="agregar" />Gasto extra
            </button>
          </div>

          {aviso && <p className="mensaje mensaje-exito" role="status">{aviso}</p>}
          {sinSenal && (
            <p className="mensaje mensaje-informacion" role="status">
              No hay señal: no podemos traer lo que cargaste antes. Abajo se ven solo los gastos que todavía no se enviaron.
            </p>
          )}
          {error && (
            <div className="mensaje mensaje-error" role="alert">
              <div><strong>No se pudo cargar la lista</strong><p>{error}</p></div>
              <button type="button" className="boton boton-secundario" onClick={recargar}>Volver a cargar</button>
            </div>
          )}

          {cargando && lista.length === 0 ? (
            <div className="estado-listado" role="status">
              <span className="indicador-carga" aria-hidden="true" />
              <p>Cargando tus gastos…</p>
            </div>
          ) : lista.length === 0 ? (
            !error && <p className="gasto-dia-vacio">Todavía no cargaste ningún gasto extra hoy.</p>
          ) : (
            <ul className="gasto-dia-lista">
              {lista.map((extra) => (
                <li key={extra.claveLocal ?? extra.id} className="gasto-fila gasto-fila-extra">
                  <div className="gasto-fila-datos">
                    <span className="gasto-fila-titulo">{extra.concepto}</span>
                    {extra.sinEnviar && <span className="estado estado-sin-enviar">Pendiente de enviar</span>}
                    {extra.tardio && <span className="gasto-marca-tardia"><Icono nombre="atencion" />{MARCA_TARDIA}</span>}
                  </div>
                  <span className="gasto-fila-monto">{formatearPesos(extra.monto)}</span>
                  {!extra.sinEnviar && !extra.tardio && (
                    <button type="button" className="boton boton-secundario gasto-fila-borrar"
                      aria-label={`Borrar el gasto extra ${extra.concepto}`}
                      onClick={() => { setErrorPopUp(''); setAviso(''); setPopUp({ tipo: 'borrar', extra }) }}>
                      <Icono nombre="borrar" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {lista.length > 0 && (
          <div className="gasto-dia-total">
            <div>
              <p className="gasto-dia-total-etiqueta">Cargaste hoy</p>
              <p className="gasto-dia-total-monto">{formatearPesos(sumaDeExtras(lista))}</p>
            </div>
          </div>
        )}
      </section>

      {popUp?.tipo === 'cargar' && (
        <PopUpGastoExtra titulo={tituloDelDia(hoy, hoy)} enviando={enviando} error={errorPopUp} onGuardar={cargar} onCerrar={cerrarPopUp} />
      )}
      {popUp?.tipo === 'borrar' && (
        <PopUpConfirmarGasto tipo="cancelar" icono="borrar" etiqueta="Gasto extra" titulo="¿Borrar este gasto extra?"
          texto={`${popUp.extra.concepto} · ${formatearPesos(popUp.extra.monto)}.`}
          textoBoton="Sí, borrar" textoOcupado="Borrando…"
          enviando={enviando} error={errorPopUp} onConfirmar={borrar} onCerrar={cerrarPopUp} />
      )}
    </>
  )
}

export default GastoDiarioCapataz
