import { useEffect, useRef, useState } from 'react'
import { cambiarEstadoOrden, listarOrdenes } from '../api/ordenesTrabajo'
import { listarPuntos } from '../api/infraestructura'
import { listarEstados } from '../api/estadosOrden'
import FormularioOrden from '../components/FormularioOrden'
import TablaOrdenes from '../components/TablaOrdenes'
import TarjetaOrden from '../components/TarjetaOrden'
import FiltrosOrdenes from '../components/FiltrosOrdenes'
import AvisoCambiosPendientes from '../components/AvisoCambiosPendientes'
import HojaComentarios from '../components/HojaComentarios'
import PopUpFinalizar from '../components/PopUpFinalizar'
import PopUpCancelar from '../components/PopUpCancelar'
import { enviarCierre } from '../api/cierreOrden'
import { FILTROS_ORDENES_VACIOS, filtrarOrdenes, rangoFechasValido } from '../utils/filtrosOrdenes'
import Icono from '../components/Icono'
import useEsCelular from '../hooks/useEsCelular'
import '../estilos-ordenes-celular.css'
import { useSesion } from '../context/useSesion'
import { puedeAsignar, puedeGestionarMantenimiento, puedeVerCajaCompleta } from '../utils/permisos'
import AccesoGastoDeHoy from '../components/AccesoGastoDeHoy'
import { useColaCambios, useCuandoSeEnvian } from '../hooks/useColaCambios'
import { REINTENTAR, aplicarPendientes, clasificarError } from '../offline/datosCola'
import {
  CANCELAR, FINALIZAR, lugaresDespuesDelCierre, mensajeDeCierre, mensajeDeErrorCierre, otrasAbiertasDelLugar, popUpDelCambio,
} from '../utils/cierreOrden'

// Lo último que se cargó con señal, por persona. Vive mientras FARO esté abierto (no se guarda en el celular):
// si se corta la señal, la lista y el desplegable de lugares siguen a la vista (y se puede cargar una OT sin señal).
const ultimaCarga = new Map()

function comportamientoDeScroll() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
}

function horaDe(fecha) {
  return fecha ? new Date(fecha).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }) : ''
}

// params.lugarId llega con "+ Nueva OT acá" (ficha del lugar en el mapa): el formulario arranca con ese lugar.
// params.desde === 'mapa': se muestra "Volver al mapa" para seguir donde estaba.
// params.tipo (ej. 'ALUMBRADO', desde la pestaña Luminarias): el formulario arranca con ese tipo de trabajo.
// params.pestana: la pestaña del mapa a la que vuelve "Volver al mapa".
// params.tramo, params.calleEntre1, params.calleEntre2: el tramo de calle marcado en el mapa (ver PaginaMapa).
function PaginaOrdenes({ params, onNavegar }) {
  const { usuario } = useSesion()
  const esCelular = useEsCelular()
  const puedeGestionar = puedeAsignar(usuario)
  const [ordenComentarios, setOrdenComentarios] = useState(null) // la OT cuya hoja de comentarios está abierta
  const [cierre, setCierre] = useState(null) // { orden, estado }: el pop-up de "Finalizar" o "Cancelar" abierto
  const [enviandoCierre, setEnviandoCierre] = useState(false)
  const [errorCierre, setErrorCierre] = useState('')
  const lugarInicial = params?.lugarId
  // Fijo mientras la pantalla está abierta (App la vuelve a armar si entra otra persona)
  const idUsuario = useRef(usuario.id)
  const recordada = ultimaCarga.get(usuario.id)
  const [ordenes, setOrdenes] = useState(() => recordada?.ordenes ?? [])
  const [cargadasA, setCargadasA] = useState(() => recordada?.hora ?? null)
  const [cargando, setCargando] = useState(() => !recordada?.ordenes)
  const [error, setError] = useState(null)
  // true si el último intento de traer las órdenes falló por falta de señal (se muestran las que ya estaban)
  const [sinSenal, setSinSenal] = useState(false)
  const [mensaje, setMensaje] = useState('')
  // La OT que se está editando, o null si el formulario está en modo "nueva"
  const [ordenEditando, setOrdenEditando] = useState(null)
  // Solo celular: el formulario arranca plegado y se abre con "Nueva orden", con "Editar" o si la navegación lo pide.
  // "formularioCerrado" se pone al guardar o cancelar y gana sobre lo que pida la navegación (params), que sigue ahí.
  const [formularioAbierto, setFormularioAbierto] = useState(false)
  const [formularioCerrado, setFormularioCerrado] = useState(false)
  // A dónde lleva el foco (y la pantalla) después del próximo dibujo: { donde: 'formulario' | 'lista' }
  const [irA, setIrA] = useState(null)
  // "+ → Nueva orden de trabajo" estando ya acá no vuelve a armar la pantalla (la key no cambia): se nota porque params.nueva cambia
  const [nuevaVista, setNuevaVista] = useState(params?.nueva)
  if (params?.nueva !== nuevaVista) {
    setNuevaVista(params?.nueva)
    if (params?.nueva) {
      setFormularioAbierto(true)
      setFormularioCerrado(false)
      setIrA({ donde: 'formulario' })
    }
  }
  // Lugares para el desplegable del formulario
  const [lugares, setLugares] = useState(() => recordada?.lugares ?? [])
  const [errorLugares, setErrorLugares] = useState(false)
  // Estados posibles de una OT (Pendiente, En curso...) con los caminos permitidos entre ellos
  const [estados, setEstados] = useState(() => recordada?.estados ?? [])
  // Id de la OT que está cambiando de estado (para deshabilitar sus botones mientras tanto)
  const [idCambiandoEstado, setIdCambiandoEstado] = useState(null)
  const [errorAccion, setErrorAccion] = useState('')
  const [filtros, setFiltros] = useState(FILTROS_ORDENES_VACIOS)
  // El cuaderno: las OT cargadas sin señal que todavía no llegaron (o que hay que revisar)
  const { cola, pendientes, conflictos } = useColaCambios(usuario)

  // La lista incluye arriba las OT cargadas sin señal ("Nueva · Sin enviar", todavía sin número)
  const ordenesVistas = aplicarPendientes(ordenes, cola, estados)
  const ordenesFiltradas = filtrarOrdenes(ordenesVistas, filtros, estados)
  const rangoValido = rangoFechasValido(filtros)

  // En la compu el formulario siempre se ve. En el celular, solo si se abrió o si algo lo pide (y no se cerró después).
  const loPideLaNavegacion = Boolean(params?.nueva || params?.desde === 'mapa' || params?.tipo || params?.programar || params?.tramo || ordenEditando)
  const mostrarFormulario = !esCelular || formularioAbierto || (loPideLaNavegacion && !formularioCerrado)

  // Celular: después de abrir el formulario el foco va a su primer título; después de plegarlo, al título de la lista
  useEffect(() => {
    if (!irA || !esCelular) return
    if (irA.donde === 'lista') {
      document.getElementById('titulo-listado-ordenes')?.focus()
      return
    }
    document.getElementById('formulario-orden')?.scrollIntoView({ behavior: comportamientoDeScroll(), block: 'start' })
    document.getElementById('titulo-paso-orden')?.focus({ preventScroll: true })
  }, [irA, esCelular])

  function abrirFormulario() {
    setFormularioAbierto(true)
    setFormularioCerrado(false)
    setIrA({ donde: 'formulario' })
  }

  // Sale de la edición y, en el celular, pliega el formulario (con el foco en la lista si se pide)
  function salirDelFormulario(llevarFocoALista) {
    setOrdenEditando(null)
    setFormularioAbierto(false)
    setFormularioCerrado(true)
    if (llevarFocoALista) setIrA({ donde: 'lista' })
  }

  function cargarOrdenes() {
    return listarOrdenes()
      .then((datos) => {
        setOrdenes(datos)
        setCargadasA(new Date().toISOString())
        setError(null)
        setSinSenal(false)
      })
      .catch((e) => {
        // Sin señal, pero con órdenes ya cargadas: se siguen mostrando (con un aviso) en vez de borrar la lista
        if (clasificarError(e) === REINTENTAR && ultimaCarga.get(idUsuario.current)?.ordenes) {
          setSinSenal(true)
          return
        }
        console.error(e)
        setError('No pudimos cargar las órdenes de trabajo. Revisá la conexión e intentá nuevamente.')
      })
      .finally(() => setCargando(false))
  }

  function recargarOrdenes() {
    setCargando(true)
    cargarOrdenes()
  }

  // Al abrir la pantalla: traemos las OT y los lugares (ordenados alfabéticamente)
  useEffect(() => {
    cargarOrdenes()
    listarPuntos()
      .then((datos) => setLugares([...datos].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))))
      .catch((e) => {
        if (clasificarError(e) === REINTENTAR && ultimaCarga.get(idUsuario.current)?.lugares?.length) return // se usan los que ya estaban
        console.error(e)
        setErrorLugares(true)
      })
    listarEstados()
      .then(setEstados)
      .catch((e) => console.error(e)) // sin estados, la tabla igual muestra el estado de cada OT
    // Cuando vuelve la señal se trae cómo están las órdenes ahora
    window.addEventListener('online', cargarOrdenes)
    return () => window.removeEventListener('online', cargarOrdenes)
  }, [])

  // Se recuerda lo cargado para usarlo si se corta la señal
  useEffect(() => {
    if (cargando || error) return
    ultimaCarga.set(usuario.id, { ordenes, lugares, estados, hora: cargadasA })
  }, [usuario.id, ordenes, lugares, estados, cargadasA, cargando, error])

  // Cuando una OT cargada sin señal llega al servidor, se trae la lista (ya con su número) y se avisa
  useCuandoSeEnvian({ pendientes, conflictos }, (enviadas) => {
    setMensaje(enviadas === 0 ? '' : `Volvió la señal: ${enviadas === 1 ? 'se registró 1 orden' : `se registraron ${enviadas} órdenes`} que habías cargado sin señal.`)
    cargarOrdenes()
  })

  // Botón "Editar" de la tabla
  function editar(orden) {
    if (!puedeGestionar) return
    setOrdenEditando(orden)
    setMensaje('')
    if (esCelular) {
      // El formulario puede estar plegado y todavía no existir: se abre y después se lleva la pantalla hasta él
      abrirFormulario()
      return
    }
    document.getElementById('formulario-orden').scrollIntoView({
      behavior: comportamientoDeScroll(),
      block: 'start',
    })
  }

  // Botones "Pasar a ..." de la tabla
  function cambiarEstado(orden, estadoNuevo) {
    if (!puedeGestionar) return
    // Finalizar y Cancelar no tienen vuelta atrás: abren su pop-up (lo manda confirmarCierre).
    // Finalizar: lugar funcionando, gasto, comentario y fotos. Cancelar: motivo opcional.
    if (popUpDelCambio(estadoNuevo)) {
      setMensaje('')
      setErrorAccion('')
      setErrorCierre('')
      setCierre({ orden, estado: estadoNuevo })
      return
    }
    setIdCambiandoEstado(orden.id)
    setMensaje('')
    setErrorAccion('')
    cambiarEstadoOrden(orden.id, estadoNuevo.id)
      .then((actualizada) => {
        // reemplazamos solo esa OT en la lista, sin volver a pedir todas
        setOrdenes((anteriores) => anteriores.map((o) => (o.id === actualizada.id ? actualizada : o)))
        setMensaje(`La OT #${actualizada.id} pasó a "${actualizada.estadoNombre}".`)
        // si justo se estaba editando y quedó cerrada, salimos de la edición
        if (estadoNuevo.cierre && ordenEditando?.id === orden.id) salirDelFormulario(false)
      })
      .catch((e) => {
        console.error(e)
        // e.message trae el motivo que explica el backend (ej: "No se puede pasar una orden de ...")
        setErrorAccion(e.message || 'No se pudo cambiar el estado. Intentá nuevamente.')
      })
      .finally(() => setIdCambiandoEstado(null))
  }

  // "Finalizar la OT" o "Cancelar la OT" en el pop-up: primero el comentario o el motivo (si hay), después el cambio
  // de estado (api/cierreOrden.js). Si algo falla, el pop-up queda abierto con lo escrito y el motivo, para reintentar.
  function confirmarCierre(datos) {
    const { orden, estado } = cierre
    const finaliza = popUpDelCambio(estado) === FINALIZAR
    setEnviandoCierre(true)
    setErrorCierre('')
    setIdCambiandoEstado(orden.id)
    enviarCierre(orden.id, datos)
      .then(({ orden: actualizada }) => {
        setOrdenes((anteriores) => anteriores.map((o) => (o.id === actualizada.id ? actualizada : o)))
        // Al finalizar, el lugar puede volver a "Funciona"; al cancelar queda como estaba
        if (finaliza) setLugares((anteriores) => lugaresDespuesDelCierre(anteriores, actualizada.lugarId, datos.cambio))
        setMensaje(mensajeDeCierre(actualizada, datos.comentario))
        if (ordenEditando?.id === orden.id) salirDelFormulario(false) // quedó cerrada: ya no se edita
        setCierre(null)
      })
      .catch((e) => {
        console.error(e)
        setErrorCierre(mensajeDeErrorCierre(e, { cancelar: !finaliza }))
      })
      .finally(() => {
        setEnviandoCierre(false)
        setIdCambiandoEstado(null)
      })
  }

  // Cuando el formulario guardó bien. Si quedó guardada sin señal, no se pide la lista (no hay red): ya se ve arriba.
  function alGuardar(texto, { sinSenal: quedoEnElCelular = false, programacion = false } = {}) {
    salirDelFormulario(true)
    setMensaje(texto)
    if (!quedoEnElCelular && !programacion) recargarOrdenes()
  }

  return (
    <>
      {esCelular ? (
        // Celular: solo el título y "Nueva orden" (mientras el formulario está abierto el botón no se dibuja)
        <div className="encabezado-pagina">
          <div className="encabezado-ordenes-fila">
            <h1>Trabajos</h1>
            {!mostrarFormulario && <button type="button" className="boton boton-primario" onClick={abrirFormulario}>
              <Icono nombre="agregar" />Nueva orden
            </button>}
            {/* Una orden nueva no tiene la "X" del formulario (esa es solo para editar): así se vuelve a la lista sin guardar */}
            {mostrarFormulario && !ordenEditando && <button type="button" className="boton boton-secundario" onClick={() => salirDelFormulario(true)}>
              <Icono nombre="cerrar" />Cerrar
            </button>}
          </div>
          {puedeVerCajaCompleta(usuario) && <AccesoGastoDeHoy onAbrir={() => onNavegar('gastoDiario')} />}
        </div>
      ) : (
        <div className="encabezado-pagina">
          <p className="sobre-titulo">TRABAJOS DEL CORRALÓN</p>
          <h1>Órdenes de trabajo</h1>
          <p>Registrá los trabajos a realizar en cada lugar del pueblo: de dónde surgen, de qué tipo son, qué tan urgentes y en qué estado están.</p>
          {puedeGestionarMantenimiento(usuario) && <button type="button" className="boton boton-secundario acceso-programaciones"
            onClick={() => onNavegar('mantenimiento')}><Icono nombre="mantenimiento" />Ver programaciones</button>}
          {puedeVerCajaCompleta(usuario) && <AccesoGastoDeHoy onAbrir={() => onNavegar('gastoDiario')} />}
        </div>
      )}

      {params?.desde === 'mapa' && (
        <div className="mensaje mensaje-informacion aviso-desde-mapa">
          <p>
            Nueva orden para <strong>{lugares.find((lugar) => lugar.id === lugarInicial)?.nombre ?? 'el lugar elegido'}</strong>.
            Cuando la registres, podés volver al mapa.
          </p>
          <button type="button" className="boton boton-secundario" onClick={() => onNavegar('mapa', { lugarId: lugarInicial, pestana: params?.pestana })}>
            <Icono nombre="volver" />Volver al mapa
          </button>
        </div>
      )}

      {/* La "key" reinicia el formulario cada vez que cambia la OT a editar */}
      {mostrarFormulario && <FormularioOrden
        key={ordenEditando?.id ?? 'nueva'}
        lugares={lugares}
        errorLugares={errorLugares}
        ordenEditando={ordenEditando}
        onGuardado={alGuardar}
        onCancelar={() => salirDelFormulario(true)}
        lugarInicial={lugarInicial}
        ubicacionDelMapa={params?.tramo ? { tramo: params.tramo, calleEntre1: params.calleEntre1, calleEntre2: params.calleEntre2 } : null}
        tipoInicial={params?.tipo}
        programarInicial={params?.programar}
        onVerProgramaciones={() => onNavegar('mantenimiento')}
      />}

      <div className="notificaciones" aria-live="polite" aria-atomic="true">
        {mensaje && <p className="mensaje mensaje-exito"><Icono nombre="guardar" />{mensaje}</p>}
        {errorAccion && <p className="mensaje mensaje-error" role="alert">{errorAccion}</p>}
      </div>

      <AvisoCambiosPendientes cola={cola} />

      <section className="panel listado" aria-labelledby="titulo-listado-ordenes" aria-busy={cargando}>
        <div className="panel-encabezado">
          <div>
            <h2 id="titulo-listado-ordenes" tabIndex={esCelular ? -1 : undefined}>Órdenes registradas</h2>
            <p>De la más reciente a la más antigua.</p>
          </div>
          {!cargando && !error && (
            <span className="contador" role="status" aria-atomic="true">
              Mostrando {ordenesFiltradas.length} de {ordenesVistas.length} {ordenesVistas.length === 1 ? 'orden' : 'órdenes'}
            </span>
          )}
        </div>

        <FiltrosOrdenes filtros={filtros} lugares={lugares} estados={estados} onCambiar={setFiltros}
          onLimpiar={() => setFiltros(FILTROS_ORDENES_VACIOS)} />

        {error && (
          <div className="mensaje mensaje-error" role="alert">
            <div><strong>No se pudo completar la operación</strong><p>{error}</p></div>
            <button type="button" className="boton boton-secundario" onClick={recargarOrdenes}>
              Volver a cargar
            </button>
          </div>
        )}

        {sinSenal && !error && !cargando && (
          <p className="mensaje mensaje-informacion" role="status">
            Sin señal: estás viendo las órdenes cargadas a las {horaDe(cargadasA)}. Las órdenes nuevas que registres quedan guardadas en este celular.
          </p>
        )}

        {cargando ? (
          <div className="estado-listado" role="status">
            <span className="indicador-carga" aria-hidden="true" />
            <p>Cargando órdenes…</p>
          </div>
        ) : (
          // Celular: tarjetas (con "Ficha", "Ver en el mapa" y "Asignar cuadrilla"); compu: la tabla de siempre
          esCelular ? (
            <TarjetaOrden
              ordenes={ordenesFiltradas}
              idEditando={ordenEditando?.id}
              onEditar={puedeGestionar ? editar : undefined}
              errorCarga={Boolean(error) || !rangoValido}
              sinCoincidencias={ordenesVistas.length > 0}
              onLimpiarFiltros={() => setFiltros(FILTROS_ORDENES_VACIOS)}
              estados={estados}
              onCambiarEstado={puedeGestionar ? cambiarEstado : undefined}
              idCambiandoEstado={idCambiandoEstado}
              onVerComentarios={setOrdenComentarios}
              onVerFicha={(lugarId) => onNavegar('ficha', { lugarId })}
              onVerEnMapa={(lugarId) => onNavegar('mapa', { lugarId, vez: Date.now() })}
              onAsignar={puedeGestionar ? () => onNavegar('asignacion') : undefined}
            />
          ) : (
            <TablaOrdenes 
              ordenes={ordenesFiltradas} 
              idEditando={ordenEditando?.id}
              onEditar={puedeGestionar ? editar : undefined}
              errorCarga={Boolean(error) || !rangoValido}
              sinCoincidencias={ordenesVistas.length > 0}
              onLimpiarFiltros={() => setFiltros(FILTROS_ORDENES_VACIOS)}
              estados={estados} 
              onCambiarEstado={puedeGestionar ? cambiarEstado : undefined}
              idCambiandoEstado={idCambiandoEstado} 
              onVerComentarios={setOrdenComentarios}
            />
          )
        )}
      </section>

      {ordenComentarios && <HojaComentarios orden={ordenComentarios} onCerrar={() => setOrdenComentarios(null)} />}

      {cierre && popUpDelCambio(cierre.estado) === CANCELAR && (
        <PopUpCancelar key={cierre.orden.id} orden={cierre.orden} estado={cierre.estado}
          enviando={enviandoCierre} error={errorCierre}
          onConfirmar={confirmarCierre} onCerrar={() => setCierre(null)} />
      )}
      {cierre && popUpDelCambio(cierre.estado) === FINALIZAR && (
        <PopUpFinalizar key={cierre.orden.id} orden={cierre.orden} estado={cierre.estado}
          lugar={lugares.find((lugar) => String(lugar.id) === String(cierre.orden.lugarId)) ?? null}
          otrasAbiertas={otrasAbiertasDelLugar(cierre.orden, ordenesVistas, estados)}
          enviando={enviandoCierre} error={errorCierre}
          onConfirmar={confirmarCierre} onCerrar={() => setCierre(null)} />
      )}
    </>
  )
}

export default PaginaOrdenes
