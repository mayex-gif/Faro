import { useEffect, useRef, useState } from 'react'
import { ORIGENES, PRIORIDADES, TIPOS_TRABAJO, etiqueta } from '../utils/ordenesTrabajo'
import { normalizar } from '../utils/buscador'
import { textoTramo } from '../utils/tramos'
import { MODOS_UBICACION } from '../utils/ubicacionEnCalle'
import {
  TOTAL_PASOS, erroresDelPaso, numeroDePaso, pasoAnterior, pasoInicial, pasoSiguiente, porcentajeAvance, primerPasoConError,
} from '../utils/pasosOrden'
import Icono from './Icono'
import ElegirOpcion from './ElegirOpcion'
import SeccionRecurrencia from './SeccionRecurrencia'
import '../estilos-formularios.css'

// Nueva OT en el celular: una pregunta por pantalla.
// Este componente SOLO muestra y navega: no guarda los datos de la orden ni envía nada. Todo llega por props desde
// FormularioOrden, que sigue siendo el dueño de los datos, de validar() y de enviar() (y de la cola sin señal).
// Su único estado propio es de navegación: en qué paso está, el filtro de lugares y si "Más opciones" está abierto.
//
// Props:
// - datos, errores, setErrores, cambiar, validar: lo de FormularioOrden (setErrores es la misma función que usa enviar()
//   para guardar los errores; acá se usa para mostrar los del paso en que el usuario intentó avanzar).
//   enviar() no viene por prop: el botón final es un submit y dispara el onSubmit del <form>, que ya es enviar().
// - lugares, errorLugares, sinLugares, guardando, guardadoIncierto, conConexion, editando, ordenEditando, error, onCancelar
// - ubicacion: { esLugarCalle, lugarSeleccionado, modoUbicacion, conTramo, callesParaTramo, tramoDeLasCalles, cruces }
// - programacion: { puedeProgramar, repite, recurrencia, cambiarRecurrencia, errorEnMasOpciones }
// - accesibilidad, mensajeCampo: los ayudantes de FormularioOrden, usados tal cual
// - idTitulo: id del título de la barra de arriba (el <form> lo apunta con aria-labelledby)
function PasosOrden({
  datos, errores, setErrores, cambiar, validar,
  lugares, errorLugares, sinLugares, guardando, guardadoIncierto, conConexion, editando, ordenEditando, error, onCancelar,
  ubicacion, programacion, accesibilidad, mensajeCampo, idTitulo,
}) {
  const { esLugarCalle, lugarSeleccionado, modoUbicacion, conTramo, callesParaTramo, tramoDeLasCalles, cruces } = ubicacion
  const { puedeProgramar, repite, recurrencia, cambiarRecurrencia, errorEnMasOpciones } = programacion

  const [paso, setPaso] = useState(() => pasoInicial({ editando }))
  const [filtro, setFiltro] = useState('')
  const [masOpciones, setMasOpciones] = useState(false)
  const tituloPaso = useRef(null)
  const pasoDondeEstaElFoco = useRef(paso)

  // Si el envío falla y hay errores por campo (de validar() o del backend), vuelve al paso del problema.
  // Se mira cuando cambia el objeto "errores" estando en "revisar" (de ahí sale el envío): así, mientras el usuario
  // corrige un paso, no lo mandamos de vuelta a otro.
  const [erroresVistos, setErroresVistos] = useState(errores)
  if (errores !== erroresVistos) {
    setErroresVistos(errores)
    const conProblema = error && paso === 'revisar' ? primerPasoConError(errores) : null
    if (conProblema) setPaso(conProblema)
  }

  // Al cambiar de paso, el foco va al título del paso (así el teclado y el lector de pantalla no quedan perdidos arriba).
  // En el primer paso mostrado no se mueve, para no robarle el foco a la página al abrirla.
  useEffect(() => {
    if (pasoDondeEstaElFoco.current === paso) return
    pasoDondeEstaElFoco.current = paso
    tituloPaso.current?.focus()
  }, [paso])

  // Avanza solo si no hay errores en ESTE paso. Usa validar() de FormularioOrden (única fuente de las reglas y mensajes)
  // y se queda con los errores que pertenecen al paso actual.
  function avanzarValidando() {
    const delPaso = erroresDelPaso(paso, validar())
    setErrores(delPaso)
    if (Object.keys(delPaso).length > 0) return
    setPaso(pasoSiguiente(paso))
  }

  // Ir a un paso desde "Cambiar" en la pantalla de revisar
  function irA(destino) {
    setPaso(destino)
  }

  // Elegir una opción guarda el valor y pasa al siguiente paso (lo elegido nunca es inválido: no hace falta validar)
  function elegirYAvanzar(evento) {
    cambiar(evento)
    setPaso(pasoSiguiente(paso))
  }

  function elegirLugar(evento) {
    cambiar(evento)
    const lugar = lugares.find((opcion) => String(opcion.id) === String(evento.target.value))
    if (lugar?.tipo !== 'CALLE') setPaso(pasoSiguiente(paso)) // una calle todavía necesita su ubicación
  }

  const numero = numeroDePaso(paso)
  const textoBarra = editando
    ? `Editar orden #${ordenEditando?.id ?? ''}`.trim()
    : numero ? `Nueva orden · ${numero} de ${TOTAL_PASOS}` : 'Nueva orden · Revisar'

  const textoFiltro = normalizar(filtro)
  const lugaresMostrados = lugares
    .filter((lugar) => lugar.instalada !== false) // sin luminarias a futuro: no llevan OT
    .filter((lugar) => textoFiltro === '' || normalizar(lugar.nombre).includes(textoFiltro))
    .map((lugar) => ({ valor: String(lugar.id), etiqueta: lugar.nombre, ayuda: lugar.tipo === 'CALLE' ? 'Calle' : undefined }))

  const textoEnviar = guardando ? 'Guardando…' : editando ? 'Guardar cambios' : repite ? 'Guardar programación' : 'Crear la orden'
  const sinEnviar = guardando || sinLugares || guardadoIncierto || (repite && !conConexion)

  // Lo que se muestra en la fila "Dónde" de la pantalla de revisar
  function textoDonde() {
    if (!lugarSeleccionado) return 'Sin elegir'
    if (!esLugarCalle) return lugarSeleccionado.nombre
    if (conTramo) return `${lugarSeleccionado.nombre} · tramo marcado`
    if (modoUbicacion === MODOS_UBICACION.ENTRE_CALLES && datos.calleEntre1 && datos.calleEntre2) {
      return `${lugarSeleccionado.nombre} · entre ${datos.calleEntre1} y ${datos.calleEntre2}`
    }
    if (modoUbicacion === MODOS_UBICACION.ALTURA && datos.altura.trim()) return `${lugarSeleccionado.nombre} · altura ${datos.altura.trim()}`
    return `${lugarSeleccionado.nombre} · toda la calle`
  }

  const botonSiguiente = (texto, alPulsar) => (
    <div className="pasos-orden__pie">
      <button type="button" className="boton-formulario boton-formulario--crear pasos-orden__boton" onClick={alPulsar}>
        {texto}
      </button>
    </div>
  )

  return (
    <div className="pasos-orden">
      <div className="pasos-orden__barra">
        {/* Volver y cerrar solo se dibujan si hacen algo; si no, su lugar queda reservado (span vacío) para que el título no se corra */}
        {pasoAnterior(paso) !== paso
          ? <button type="button" className="pasos-orden__icono" aria-label="Volver al paso anterior" onClick={() => setPaso(pasoAnterior(paso))}>
            <Icono nombre="volver" />
          </button>
          : <span className="pasos-orden__icono-lugar" aria-hidden="true" />}
        <h2 id={idTitulo} className="pasos-orden__titulo-barra">{textoBarra}</h2>
        {editando
          ? <button type="button" className="pasos-orden__icono" aria-label="Cancelar la edición" onClick={onCancelar}>
            <Icono nombre="cerrar" />
          </button>
          : <span className="pasos-orden__icono-lugar" aria-hidden="true" />}
      </div>
      <div className="pasos-orden__avance" role="progressbar" aria-label="Avance de la orden"
        aria-valuenow={porcentajeAvance(paso)} aria-valuemin="0" aria-valuemax="100">
        <div className="pasos-orden__avance-relleno" style={{ width: `${porcentajeAvance(paso)}%` }} />
      </div>

      {paso === 'tipo' && (
        <section className="pasos-orden__paso" aria-labelledby="titulo-paso-orden">
          <h3 id="titulo-paso-orden" className="pasos-orden__titulo" ref={tituloPaso} tabIndex={-1}>Tipo de trabajo</h3>
          <ElegirOpcion variante="filas" nombre="tipo" leyenda="Tipo de trabajo" opciones={TIPOS_TRABAJO}
            valor={datos.tipo} onCambiar={elegirYAvanzar} error={errores.tipo} obligatorio />
          {botonSiguiente('Siguiente', avanzarValidando)}
        </section>
      )}

      {paso === 'lugar' && (
        <section className="pasos-orden__paso" aria-labelledby="titulo-paso-orden">
          <h3 id="titulo-paso-orden" className="pasos-orden__titulo" ref={tituloPaso} tabIndex={-1}>¿Dónde?</h3>
          <div className="campo">
            <label htmlFor="filtro-lugar">Buscar un lugar</label>
            <input id="filtro-lugar" type="search" autoComplete="off" value={filtro} onChange={(evento) => setFiltro(evento.target.value)}
              onKeyDown={(evento) => { if (evento.key === 'Enter') evento.preventDefault() }}
              disabled={sinLugares || errorLugares} />
          </div>
          {lugaresMostrados.length === 0 && !sinLugares && !errorLugares && (
            <p className="ayuda-campo" role="status">Ningún lugar coincide con "{filtro}".</p>
          )}
          <ElegirOpcion variante="filas" nombre="lugarId" leyenda="Lugar" opciones={lugaresMostrados}
            valor={datos.lugarId} onCambiar={elegirLugar} error={errores.lugarId} deshabilitado={sinLugares || errorLugares} obligatorio />

          {/* ---------- Ubicación dentro de la calle: igual que en la versión de la compu ---------- */}
          <div className="campos">
            {esLugarCalle && <div className="campo">
              <label htmlFor="modoUbicacion">Ubicación dentro de la calle</label>
              <select id="modoUbicacion" name="modoUbicacion" value={datos.modoUbicacion} onChange={cambiar}
                {...accesibilidad(errores.tramo ? 'tramo' : 'modoUbicacion')}>
                <option value="NINGUNA">Toda la calle</option>
                {datos.tramo && <option value="TRAMO">Tramo marcado</option>}
                <option value="ENTRE_CALLES">Entre calles</option>
                <option value="ALTURA">Por altura</option>
              </select>
              {errores.tramo ? mensajeCampo('tramo') : mensajeCampo('modoUbicacion')}
            </div>}
            {/* Tramo marcado en el mapa (o el que ya tenía la OT): se muestra cuál es y se puede volver a toda la calle */}
            {esLugarCalle && conTramo && <div className="campo campo-ancho resumen-tramo" aria-live="polite">
              <p><Icono nombre="calle" /><span><strong>Tramo marcado:</strong> {textoTramo(lugarSeleccionado, cruces, datos.tramo)}</span></p>
              <button type="button" className="boton boton-secundario" onClick={() => cambiar({ target: { name: 'modoUbicacion', value: 'NINGUNA' } })}>
                Usar toda la calle
              </button>
            </div>}
            {esLugarCalle && modoUbicacion === MODOS_UBICACION.ENTRE_CALLES && callesParaTramo.length === 0 && !errores.modoUbicacion && (
              <p className="mensaje mensaje-informacion campo-ancho">
                {lugarSeleccionado.nombre} no cruza con ninguna calle cargada: usá "Por altura" o "Toda la calle".
              </p>
            )}
            {esLugarCalle && (modoUbicacion === MODOS_UBICACION.ENTRE_CALLES || conTramo) && callesParaTramo.length >= 2 && <>
              <div className="campo"><label htmlFor="calleEntre1">Entre calle {!conTramo && <span aria-hidden="true">*</span>}</label>
                <select id="calleEntre1" name="calleEntre1" value={datos.calleEntre1} onChange={cambiar} {...accesibilidad('calleEntre1', 'ayuda-entre-calles')}>
                  <option value="">{conTramo ? 'Sin elegir' : 'Elegí una calle…'}</option>
                  {callesParaTramo.map((nombre) => <option key={nombre} value={nombre}>{nombre}</option>)}
                </select>
                {mensajeCampo('calleEntre1', 'ayuda-entre-calles', conTramo
                  ? 'Solo las calles que limitan el tramo.'
                  : `Solo las calles que cruzan ${lugarSeleccionado.nombre}.`)}</div>
              <div className="campo"><label htmlFor="calleEntre2">Y calle {!conTramo && <span aria-hidden="true">*</span>}</label>
                <select id="calleEntre2" name="calleEntre2" value={datos.calleEntre2} onChange={cambiar} {...accesibilidad('calleEntre2')}>
                  <option value="">{conTramo ? 'Sin elegir' : 'Elegí una calle…'}</option>
                  {callesParaTramo.filter((nombre) => nombre !== datos.calleEntre1).map((nombre) => <option key={nombre} value={nombre}>{nombre}</option>)}
                </select>
                {mensajeCampo('calleEntre2')}</div>
            </>}
            {tramoDeLasCalles && <p className="ayuda-campo campo-ancho" aria-live="polite">
              Tramo: {textoTramo(lugarSeleccionado, cruces, tramoDeLasCalles)}. Se dibuja en el mapa.
            </p>}
            {esLugarCalle && datos.modoUbicacion === 'ALTURA' && <div className="campo">
              <label htmlFor="altura">Altura <span aria-hidden="true">*</span></label>
              <input id="altura" name="altura" maxLength={20} value={datos.altura} onChange={cambiar} {...accesibilidad('altura')} />
              {mensajeCampo('altura')}</div>}
          </div>
          {botonSiguiente('Siguiente', avanzarValidando)}
        </section>
      )}

      {paso === 'prioridad' && (
        <section className="pasos-orden__paso" aria-labelledby="titulo-paso-orden">
          <h3 id="titulo-paso-orden" className="pasos-orden__titulo" ref={tituloPaso} tabIndex={-1}>¿Qué tan urgente?</h3>
          <ElegirOpcion variante="filas" nombre="prioridad" leyenda="¿Qué tan urgente?" opciones={PRIORIDADES}
            valor={datos.prioridad} onCambiar={elegirYAvanzar} error={errores.prioridad} obligatorio />
          {botonSiguiente('Siguiente', avanzarValidando)}
        </section>
      )}

      {paso === 'detalle' && (
        <section className="pasos-orden__paso" aria-labelledby="titulo-paso-orden">
          <h3 id="titulo-paso-orden" className="pasos-orden__titulo" ref={tituloPaso} tabIndex={-1}>Contalo en una línea</h3>
          <div className="campos">
            <div className="campo campo-ancho">
              <label htmlFor="descripcion">Descripción <span aria-hidden="true">*</span></label>
              <textarea id="descripcion" name="descripcion" rows={3} maxLength={500}
                value={datos.descripcion} onChange={cambiar} required
                {...accesibilidad('descripcion', 'ayuda-descripcion')} />
              {mensajeCampo('descripcion', 'ayuda-descripcion', 'Qué hay que hacer. Ej.: Cortar el pasto del sector juegos.')}
            </div>
          </div>
          <ElegirOpcion variante="pastillas" nombre="origen" leyenda="¿De dónde surge?" opciones={ORIGENES}
            valor={repite ? 'PLAN_MANTENIMIENTO' : datos.origen} onCambiar={cambiar} error={errores.origen}
            deshabilitado={repite} obligatorio />
          {/* Abierta si el usuario la abrió o si hay un error adentro (igual que en la versión de la compu) */}
          <details className="mas-opciones" open={masOpciones || errorEnMasOpciones} onToggle={(evento) => setMasOpciones(evento.currentTarget.open)}>
            <summary>Más opciones</summary>
            <div className="mas-opciones__contenido">
              <div className="campos">
                <div className="campo">
                  <label htmlFor="montoAproximado">Monto aproximado gastado</label>
                  <div className="entrada-con-prefijo">
                    <span aria-hidden="true">$</span>
                    <input id="montoAproximado" name="montoAproximado" type="number" min="0" step="0.01"
                      value={datos.montoAproximado} onChange={cambiar} {...accesibilidad('montoAproximado')} />
                  </div>
                  {mensajeCampo('montoAproximado', null, 'Opcional. Se incluye en los reportes como estimación.')}
                </div>
              </div>
              {puedeProgramar && <SeccionRecurrencia datos={recurrencia} errores={errores} onCambiar={cambiarRecurrencia} conConexion={conConexion} />}
            </div>
          </details>
          {botonSiguiente('Revisar y crear', avanzarValidando)}
        </section>
      )}

      {paso === 'revisar' && (
        <section className="pasos-orden__paso" aria-labelledby="titulo-paso-orden">
          <h3 id="titulo-paso-orden" className="pasos-orden__titulo" ref={tituloPaso} tabIndex={-1}>Revisá la orden</h3>
          <div className="pasos-orden__tarjeta">
            <div className="pasos-orden__tarjeta-tipo">
              <div>
                <span className="pasos-orden__dato-nombre">Tipo de trabajo</span>
                <strong className="pasos-orden__dato-valor">{datos.tipo ? etiqueta(TIPOS_TRABAJO, datos.tipo) : 'Sin elegir'}</strong>
              </div>
              <button type="button" className="pasos-orden__cambiar" onClick={() => irA('tipo')} aria-label="Cambiar el tipo de trabajo">Cambiar</button>
            </div>
            <div className="pasos-orden__fila">
              <div>
                <span className="pasos-orden__dato-nombre">Dónde</span>
                <strong className="pasos-orden__dato-valor">{textoDonde()}</strong>
              </div>
              <button type="button" className="pasos-orden__cambiar" onClick={() => irA('lugar')} aria-label="Cambiar dónde">Cambiar</button>
            </div>
            <div className="pasos-orden__fila">
              <div>
                <span className="pasos-orden__dato-nombre">Urgencia</span>
                <strong className="pasos-orden__dato-valor">{etiqueta(PRIORIDADES, datos.prioridad)}</strong>
              </div>
              <button type="button" className="pasos-orden__cambiar" onClick={() => irA('prioridad')} aria-label="Cambiar la urgencia">Cambiar</button>
            </div>
            <div className="pasos-orden__fila">
              <div>
                <span className="pasos-orden__dato-nombre">Surge de</span>
                <strong className="pasos-orden__dato-valor">{repite ? etiqueta(ORIGENES, 'PLAN_MANTENIMIENTO') : datos.origen ? etiqueta(ORIGENES, datos.origen) : 'Sin elegir'}</strong>
              </div>
              <button type="button" className="pasos-orden__cambiar" onClick={() => irA('detalle')} aria-label="Cambiar de dónde surge">Cambiar</button>
            </div>
            <div className="pasos-orden__fila">
              <div>
                <span className="pasos-orden__dato-nombre">Descripción</span>
                <span className="pasos-orden__dato-valor">{datos.descripcion.trim() || 'Sin completar'}</span>
              </div>
              <button type="button" className="pasos-orden__cambiar" onClick={() => irA('detalle')} aria-label="Cambiar la descripción">Cambiar</button>
            </div>
          </div>
          {!conConexion && <p className="mensaje mensaje-informacion" role="status">
            {repite
              ? 'No hay señal: para guardar la programación necesitás conexión.'
              : 'No hay señal: la orden se guarda en este celular y se manda sola cuando vuelva.'}
          </p>}
          <div className="pasos-orden__pie">
            <button type="submit" className="boton-formulario boton-formulario--crear pasos-orden__boton" disabled={sinEnviar}>
              <Icono nombre="guardar" />
              {textoEnviar}
            </button>
          </div>
        </section>
      )}
    </div>
  )
}

export default PasosOrden
