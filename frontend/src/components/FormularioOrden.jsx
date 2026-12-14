import { useEffect, useMemo, useRef, useState } from 'react'
import { actualizarOrden } from '../api/ordenesTrabajo'
import { crearRegla } from '../api/mantenimiento'
import { enviarOperacion } from '../api/sincronizacion'
import { ORIGENES, PRIORIDADES, TIPOS_TRABAJO, resumenDeLaOrden } from '../utils/ordenesTrabajo'
import Icono from './Icono'
import { useSesion } from '../context/useSesion'
import { guardarOperacion } from '../offline/cola'
import { REINTENTAR, clasificarError, crearAltaOrden } from '../offline/datosCola'
import { puedeGestionarMantenimiento } from '../utils/permisos'
import { fechaProgramada, pedidoDeProgramacion, recurrenciaInicial, validarProgramacion } from '../utils/recurrencia'
import { textoTramo, tramoEntre } from '../utils/tramos'
import { MODOS_UBICACION, callesOfrecidas, crucesDeLaCalle, pedidoDeUbicacion, ubicacionInicial, validarUbicacion } from '../utils/ubicacionEnCalle'
import SeccionRecurrencia from './SeccionRecurrencia'
import ElegirOpcion from './ElegirOpcion'
import EncabezadoFormulario from './EncabezadoFormulario'
import PasosOrden from './PasosOrden'
import useEsCelular from '../hooks/useEsCelular'
import '../estilos-mantenimiento.css'
import '../estilos-calles.css'
import '../estilos-formularios.css'

// Valores con los que arranca el formulario al crear una OT.
// Tipo, origen y lugar arrancan vacíos para obligar a elegirlos; la prioridad arranca en "Media".
const FORMULARIO_VACIO = {
  descripcion: '',
  tipo: '',
  origen: '',
  prioridad: 'MEDIA',
  lugarId: '',
  modoUbicacion: 'NINGUNA',
  calleEntre1: '',
  calleEntre2: '',
  altura: '',
  tramo: null, // solo calles: la parte de la calle (GeoJSON LineString); null = toda la calle
  montoAproximado: '',
}

// Al cambiar de lugar se borra la ubicación dentro de la calle (era de la calle anterior)
const SIN_UBICACION = { modoUbicacion: 'NINGUNA', calleEntre1: '', calleEntre2: '', altura: '', tramo: null }

// Convierte una OT que viene del backend en los valores del formulario
function ordenAFormulario(orden) {
  return {
    descripcion: orden.descripcion,
    tipo: orden.tipo,
    origen: orden.origen,
    prioridad: orden.prioridad,
    lugarId: String(orden.lugarId), // los <select> trabajan con texto
    ...ubicacionInicial(orden), // modoUbicacion, calleEntre1, calleEntre2, altura y tramo
    montoAproximado: orden.montoAproximado ?? '',
  }
}

// Campos que tienen su lugar a la vista en los bloques 1 a 4 (cualquier otro error está en "Más opciones")
const CAMPOS_VISIBLES = ['descripcion', 'tipo', 'origen', 'prioridad', 'lugarId', 'modoUbicacion', 'tramo', 'calleEntre1', 'calleEntre2', 'altura']

// Props:
// - lugares: lista de lugares para el desplegable
// - errorLugares: true si no se pudieron cargar los lugares
// - ordenEditando: la OT a editar, o null si se está creando una nueva
// - onGuardado(texto, { sinSenal, programacion }): avisa si quedó en el celular o si se guardó solo una programación
// - onCancelar: se llama al cancelar la edición
// - lugarInicial: id del lugar con el que arranca una OT nueva ("+ Nueva OT acá" en la ficha del mapa); puede faltar
// - ubicacionDelMapa: { tramo, calleEntre1, calleEntre2 } si en el mapa se marcó un tramo de la calle; puede faltar
// - programarInicial: abre la opción periódica al llegar desde Mantenimiento
// - onVerProgramaciones: permite revisar las reglas si no se pudo confirmar un alta
function FormularioOrden({ lugares, errorLugares, ordenEditando, onGuardado, onCancelar, lugarInicial, ubicacionDelMapa, tipoInicial, programarInicial, onVerProgramaciones }) {
  const { usuario } = useSesion()
  const esCelular = useEsCelular() // en el celular el formulario es una pregunta por pantalla (PasosOrden)
  const editando = ordenEditando != null
  const [datos, setDatos] = useState(() => {
    if (editando) return ordenAFormulario(ordenEditando)
    let inicial = lugarInicial != null ? { ...FORMULARIO_VACIO, lugarId: String(lugarInicial) } : FORMULARIO_VACIO
    // Tramo marcado en el mapa: arranca en "Tramo marcado" con las calles que lo limitan ya elegidas
    if (lugarInicial != null && ubicacionDelMapa?.tramo) inicial = { ...inicial, ...ubicacionInicial(ubicacionDelMapa) }
    // Desde la pestaña Luminarias del mapa, el tipo arranca en "Alumbrado" (se puede cambiar)
    return tipoInicial ? { ...inicial, tipo: tipoInicial } : inicial
  })
  const [errores, setErrores] = useState({}) // errores por campo: { descripcion: '...', tipo: '...' }
  const [error, setError] = useState(null)   // mensaje general, abajo del formulario
  const [guardando, setGuardando] = useState(false)
  const puedeProgramar = puedeGestionarMantenimiento(usuario) && !editando
  const [recurrencia, setRecurrencia] = useState(() => ({ ...recurrenciaInicial(), habilitada: Boolean(programarInicial && puedeProgramar) }))
  const repite = puedeProgramar && recurrencia.habilitada
  const [conConexion, setConConexion] = useState(() => navigator.onLine !== false)
  const [guardadoIncierto, setGuardadoIncierto] = useState(false)
  const envioEnCurso = useRef(false)

  // Solo de presentación: si el usuario está cambiando el lugar, se ve el desplegable en vez de la tarjeta
  const [cambiandoLugar, setCambiandoLugar] = useState(false)
  // Solo de presentación: la sección "Más opciones" (monto y programación) está cerrada hasta que el usuario la abre
  const [masOpciones, setMasOpciones] = useState(false)

  useEffect(() => {
    function actualizarConexion() { setConConexion(navigator.onLine !== false) }
    window.addEventListener('online', actualizarConexion)
    window.addEventListener('offline', actualizarConexion)
    return () => {
      window.removeEventListener('online', actualizarConexion)
      window.removeEventListener('offline', actualizarConexion)
    }
  }, [])

  const sinLugares = !errorLugares && lugares.length === 0
  const lugarSeleccionado = lugares.find((lugar) => String(lugar.id) === String(datos.lugarId))
  const esLugarCalle = lugarSeleccionado?.tipo === 'CALLE'
  const modoUbicacion = esLugarCalle ? datos.modoUbicacion : 'NINGUNA'
  // Las esquinas de la calle elegida y las calles "lógicas" para "Entre calles" (utils/ubicacionEnCalle.js)
  const cruces = useMemo(() => crucesDeLaCalle(lugarSeleccionado, lugares), [lugarSeleccionado, lugares])
  const callesParaTramo = callesOfrecidas({
    calle: lugarSeleccionado, cruces, modo: modoUbicacion, tramo: datos.tramo, elegidas: [datos.calleEntre1, datos.calleEntre2],
  })
  const conTramo = modoUbicacion === MODOS_UBICACION.TRAMO && datos.tramo
  const tramoDeLasCalles = modoUbicacion === MODOS_UBICACION.ENTRE_CALLES && datos.calleEntre1 && datos.calleEntre2
    ? tramoEntre(lugarSeleccionado, cruces, datos.calleEntre1, datos.calleEntre2) : null

  // Hay un error en algo escondido en "Más opciones": el monto o la programación.
  // Es cualquier error cuya clave no es un campo visible de los bloques 1 a 4.
  const errorEnMasOpciones = Object.entries(errores).some(([campo, texto]) => texto && !CAMPOS_VISIBLES.includes(campo))

  // Al editar, o si ya viene el lugar elegido, el cursor arranca en la descripción
  useEffect(() => {
    // En el celular el campo puede no estar en pantalla (el formulario se muestra paso a paso): por eso el ?.
    if (editando || lugarInicial != null) document.getElementById('descripcion')?.focus({ preventScroll: true })
  }, [editando, lugarInicial])

  function cambiar(evento) {
    const { name, value } = evento.target
    setDatos((anterior) => {
      if (name === 'lugarId') return { ...anterior, ...SIN_UBICACION, lugarId: value }
      return { ...anterior, [name]: value }
    })
    // Si el campo tenía un error y el usuario lo está corrigiendo, lo sacamos
    if (errores[name]) setErrores({ ...errores, [name]: undefined })
  }

  function cambiarRecurrencia(evento) {
    const { name, value, type, checked } = evento.target
    setRecurrencia((anterior) => ({ ...anterior, [name]: type === 'checkbox' ? checked : value }))
    setErrores((anteriores) => ({ ...anteriores, [name]: undefined }))
    setError(null)
  }

  // Revisa todos los campos y devuelve los errores encontrados ({} si está todo bien)
  function validar() {
    const encontrados = {}
    const descripcion = datos.descripcion.trim()
    if (descripcion === '') encontrados.descripcion = 'La descripción es obligatoria.'
    else if (descripcion.length > 500) encontrados.descripcion = 'La descripción no puede superar los 500 caracteres.'
    if (!datos.tipo) encontrados.tipo = 'Elegí el tipo de trabajo.'
    if (!repite && !datos.origen) encontrados.origen = 'Elegí de dónde surge la orden.'
    if (!datos.prioridad) encontrados.prioridad = 'Elegí la prioridad.'
    if (!datos.lugarId) encontrados.lugarId = 'Elegí el lugar donde se va a trabajar.'
    if (esLugarCalle) Object.assign(encontrados, validarUbicacion({ ...datos, modoUbicacion }, callesParaTramo))
    if (datos.montoAproximado !== '' && (!Number.isFinite(Number(datos.montoAproximado)) || Number(datos.montoAproximado) < 0)) {
      encontrados.montoAproximado = 'Ingresá un monto igual o mayor a cero.'
    }
    return repite ? { ...encontrados, ...validarProgramacion(datos, recurrencia) } : encontrados
  }

  async function enviar(evento) {
    evento.preventDefault()
    if (envioEnCurso.current || guardadoIncierto) return
    if (repite && navigator.onLine === false) {
      setError('Necesitás conexión para guardar la programación. Tus datos siguen en el formulario.')
      return
    }

    const encontrados = validar()
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) {
      setError('Revisá los campos marcados en rojo.')
      return
    }

    const orden = {
      descripcion: datos.descripcion.trim(),
      tipo: datos.tipo,
      origen: datos.origen,
      prioridad: datos.prioridad,
      lugarId: Number(datos.lugarId),
      // calleEntre1, calleEntre2, altura y tramo (siempre va el tramo: el PUT reemplaza todo)
      ...pedidoDeUbicacion({ calle: lugarSeleccionado, cruces, datos: { ...datos, modoUbicacion } }),
      montoAproximado: datos.montoAproximado === '' ? null : Number(datos.montoAproximado),
    }

    envioEnCurso.current = true
    setGuardando(true)
    setError(null)
    try {
      if (repite) {
        // Un único pedido: no crea además una OT común ni adelanta la ejecución del motor.
        const regla = await crearRegla(pedidoDeProgramacion(datos, recurrencia))
        setDatos(FORMULARIO_VACIO)
        setRecurrencia(recurrenciaInicial())
        onGuardado(`Se guardó la programación "${regla.titulo}". Primera fecha prevista: ${fechaProgramada(regla.proximaEjecucion)}. Las OT se generarán automáticamente cuando corresponda.`,
          { programacion: true })
      } else if (editando) {
        await actualizarOrden(ordenEditando.id, orden)
        onGuardado('Los cambios de la orden se guardaron correctamente.')
      } else {
        await registrar(orden)
      }
    } catch (e) {
      console.error(e)
      if (repite && clasificarError(e) === REINTENTAR) {
        // El POST de reglas no es idempotente. Si se perdió la respuesta, no se reenvía ni se encola.
        setGuardadoIncierto(true)
        setError('No pudimos confirmar si se guardó la programación. Revisá Mantenimiento periódico antes de intentar crearla nuevamente, para evitar duplicados. No se agregó a la cola sin conexión.')
        return
      }
      // Si el backend devolvió errores por campo (400), los mostramos debajo de cada campo
      // (la ventanilla de altas los nombra "orden.descripcion": nos quedamos con "descripcion")
      if (e.errores && Object.keys(e.errores).length > 0) {
        setErrores(Object.fromEntries(Object.entries(e.errores).map(([campo, texto]) => [campo.replace(/^orden\./, '').replace(/^tipoTrabajo$/, 'tipo'), texto])))
      }
      // 400, 404 y 409 traen un mensaje claro del backend (y "propio" marca los nuestros); para el resto, uno genérico
      setError([400, 404, 409].includes(e.estado) || e.propio
        ? e.message
        : 'No pudimos guardar la orden. Revisá la conexión e intentá nuevamente. Tus datos siguen en el formulario.')
    } finally {
      envioEnCurso.current = false
      setGuardando(false)
    }
  }

  // Una OT nueva se manda con su número de comanda (PUT /api/sincronizacion/altas-orden/{numero}).
  // Si se corta la señal, se anota en el cuaderno con ESE MISMO número: aunque el primer envío hubiera llegado,
  // el backend la reconoce y no la crea dos veces. Cuando vuelve la red, el cartero la manda sola.
  async function registrar(orden) {
    const lugar = lugares.find((opcion) => String(opcion.id) === String(orden.lugarId))
    const operacion = crearAltaOrden(usuario, orden, lugar?.nombre ?? '')
    try {
      if (navigator.onLine === false) throw new TypeError('Sin señal')
      await enviarOperacion(operacion)
      setDatos(FORMULARIO_VACIO)
      onGuardado('La orden de trabajo se registró correctamente.')
    } catch (e) {
      if (clasificarError(e) !== REINTENTAR) throw e
      try {
        await guardarOperacion(operacion)
      } catch {
        throw Object.assign(new Error('No hay señal y este navegador no permite guardar la orden. Tus datos siguen en el formulario.'),
          { propio: true })
      }
      setDatos(FORMULARIO_VACIO)
      onGuardado(`No hay señal: la orden "${orden.descripcion}" quedó guardada en este celular y se registra sola cuando vuelva la señal.`,
        { sinSenal: true })
    }
  }

  // Ayuda para no repetir: devuelve los atributos de accesibilidad de un campo
  // (si tiene error, lo marca como inválido y lo vincula a su mensaje de error)
  function accesibilidad(campo, idAyuda) {
    return {
      'aria-invalid': Boolean(errores[campo]),
      'aria-describedby': errores[campo] ? `error-${campo}` : idAyuda,
    }
  }

  // Muestra el error del campo, o su ayuda si no hay error
  function mensajeCampo(campo, idAyuda, ayuda) {
    if (errores[campo]) return <p className="error-campo" id={`error-${campo}`}>{errores[campo]}</p>
    return ayuda ? <p className="ayuda-campo" id={idAyuda}>{ayuda}</p> : null
  }

  return (
    <form id="formulario-orden" className={editando ? 'panel formulario formulario-editando' : 'panel formulario'}
      onSubmit={enviar} noValidate aria-labelledby="titulo-formulario-orden" aria-busy={guardando}>
      {/* En el celular, PasosOrden trae su propia barra con el título (con el mismo id): no se repite este encabezado */}
      {!esCelular && <EncabezadoFormulario
        tipo="crear"
        icono="orden"
        titulo={editando ? `Editar orden #${ordenEditando.id}` : 'Nueva orden de trabajo'}
        ayuda={editando ? 'Cambiá lo que haga falta y guardá.' : 'Pedir un trabajo · tocá una opción en cada bloque'}
        etiqueta={editando ? 'En edición' : undefined}
        idTitulo="titulo-formulario-orden"
      />}

      <fieldset className="formulario-cuerpo" disabled={guardando || guardadoIncierto}>
        <legend className="solo-lectores">Datos de la orden de trabajo</legend>

        {errorLugares && (
          <p className="mensaje mensaje-error" role="alert">
            No pudimos cargar la lista de lugares. Volvé a abrir la pantalla para intentar nuevamente.
          </p>
        )}
        {sinLugares && (
          <p className="mensaje mensaje-informacion">
            Todavía no hay lugares registrados. Primero registrá uno en la pantalla de Infraestructura.
          </p>
        )}

        {esCelular ? (
          <PasosOrden
            datos={datos} errores={errores} setErrores={setErrores} cambiar={cambiar} validar={validar}
            lugares={lugares} errorLugares={errorLugares} sinLugares={sinLugares} guardando={guardando}
            guardadoIncierto={guardadoIncierto} conConexion={conConexion} editando={editando} ordenEditando={ordenEditando}
            error={error} onCancelar={onCancelar} accesibilidad={accesibilidad} mensajeCampo={mensajeCampo}
            idTitulo="titulo-formulario-orden"
            ubicacion={{ esLugarCalle, lugarSeleccionado, modoUbicacion, conTramo, callesParaTramo, tramoDeLasCalles, cruces }}
            programacion={{ puedeProgramar, repite, recurrencia, cambiarRecurrencia, errorEnMasOpciones }}
          />
        ) : (
        <div className="formulario-secciones-nuevo">
          {/* ---------- Columna izquierda: qué hay que hacer ---------- */}
          <div className="columna-formulario">
            <section className="bloque-orden" aria-labelledby="titulo-bloque-tipo">
              <h3 id="titulo-bloque-tipo" className="bloque-orden__titulo">
                <span className="bloque-orden__numero" aria-hidden="true">1</span>Tipo de trabajo <span aria-hidden="true">*</span>
              </h3>
              {/* La leyenda del grupo se esconde a la vista (el título del bloque ya está) pero le da nombre al grupo */}
              <ElegirOpcion variante="tarjetas" nombre="tipo" leyenda="Tipo de trabajo" opciones={TIPOS_TRABAJO}
                valor={datos.tipo} onCambiar={cambiar} error={errores.tipo} obligatorio />
            </section>

            <section className="bloque-orden" aria-labelledby="titulo-bloque-descripcion">
              <h3 id="titulo-bloque-descripcion" className="bloque-orden__titulo">Contalo en una línea</h3>
              <div className="campos">
                <div className="campo campo-ancho">
                  <label htmlFor="descripcion">Descripción <span aria-hidden="true">*</span></label>
                  <textarea id="descripcion" name="descripcion" rows={3} maxLength={500}
                    value={datos.descripcion} onChange={cambiar} required
                    {...accesibilidad('descripcion', 'ayuda-descripcion')} />
                  {mensajeCampo('descripcion', 'ayuda-descripcion', 'Qué hay que hacer. Ej.: Cortar el pasto del sector juegos.')}
                </div>
              </div>
            </section>
          </div>

          {/* ---------- Columna derecha: dónde, de dónde surge y urgencia ---------- */}
          <div className="columna-formulario columna-formulario--derecha">
            <section className="bloque-orden" aria-labelledby="titulo-bloque-donde">
              <h3 id="titulo-bloque-donde" className="bloque-orden__titulo">
                <span className="bloque-orden__numero" aria-hidden="true">2</span>¿Dónde?
              </h3>
              <div className="campos">
                <div className="campo campo-ancho">
                  {(!lugarSeleccionado || cambiandoLugar || errores.lugarId) ? (<>
                    <label htmlFor="lugarId">Lugar <span aria-hidden="true">*</span></label>
                    <select id="lugarId" name="lugarId" value={datos.lugarId} required autoFocus={cambiandoLugar}
                      onChange={(evento) => { cambiar(evento); setCambiandoLugar(false) }}
                      disabled={sinLugares || errorLugares} {...accesibilidad('lugarId', 'ayuda-lugar')}>
                      <option value="">Elegí un lugar…</option>
                      {lugares.filter((lugar) => lugar.instalada !== false).map((lugar) => ( // sin luminarias a futuro: no llevan OT
                        <option key={lugar.id} value={lugar.id}>{lugar.nombre}</option>
                      ))}
                    </select>
                  </>) : (<>
                    <span className="etiqueta-campo" id="etiqueta-lugar">Lugar <span aria-hidden="true">*</span></span>
                    <div className="lugar-elegido" role="group" aria-labelledby="etiqueta-lugar">
                      <Icono nombre="lugar" className="lugar-elegido__icono" />
                      <div className="lugar-elegido__textos">
                        <strong className="lugar-elegido__nombre">{lugarSeleccionado.nombre}</strong>
                        {esLugarCalle && <span className="lugar-elegido__detalle">Calle</span>}
                      </div>
                      <button type="button" className="lugar-elegido__cambiar" onClick={() => setCambiandoLugar(true)}
                        aria-label={`Cambiar el lugar (ahora: ${lugarSeleccionado.nombre})`}>
                        Cambiar
                      </button>
                    </div>
                  </>)}
                  {mensajeCampo('lugarId', 'ayuda-lugar', 'El lugar del pueblo donde se va a realizar el trabajo.')}
                </div>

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
                  <button type="button" className="boton boton-secundario" onClick={() => setDatos((anterior) => ({ ...anterior, modoUbicacion: 'NINGUNA' }))}>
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
            </section>

            <section className="bloque-orden bloque-orden--origen" aria-labelledby="titulo-bloque-origen">
              <h3 id="titulo-bloque-origen" className="bloque-orden__titulo">
                <span className="bloque-orden__numero" aria-hidden="true">3</span>¿De dónde surge? <span aria-hidden="true">*</span>
              </h3>
              <ElegirOpcion variante="pastillas" nombre="origen" leyenda="¿De dónde surge?" opciones={ORIGENES}
                valor={repite ? 'PLAN_MANTENIMIENTO' : datos.origen} onCambiar={cambiar} error={errores.origen}
                deshabilitado={repite} obligatorio />
            </section>

            <section className="bloque-orden" aria-labelledby="titulo-bloque-urgencia">
              <h3 id="titulo-bloque-urgencia" className="bloque-orden__titulo">
                <span className="bloque-orden__numero" aria-hidden="true">4</span>¿Qué tan urgente? <span aria-hidden="true">*</span>
              </h3>
              <ElegirOpcion variante="prioridad" nombre="prioridad" leyenda="¿Qué tan urgente?" opciones={PRIORIDADES}
                valor={datos.prioridad} onCambiar={cambiar} error={errores.prioridad} obligatorio />
            </section>

            {/* Abierta si el usuario la abrió o si hay un error adentro. Mientras haya un error sin resolver no se puede
                colapsar, a propósito: no tiene sentido esconder algo que impide guardar. */}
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
          </div>
        </div>
        )}

        {editando && ordenEditando.reglaMantenimientoId != null && <p className="mensaje mensaje-informacion">
          Estás editando esta OT. La frecuencia y las próximas órdenes se gestionan desde Mantenimiento periódico.
        </p>}

        {error && <p className="mensaje mensaje-error" role="alert">{error}</p>}
      </fieldset>

      {/* En el celular el botón de enviar vive en PasosOrden; acá solo queda el acceso a revisar programaciones */}
      {esCelular && guardadoIncierto && <div className="formulario-pie">
        <button type="button" className="boton boton-secundario" onClick={onVerProgramaciones}>Revisar programaciones</button>
      </div>}
      {!esCelular && <div className="formulario-pie">
        <p className="ayuda-campo"><span aria-hidden="true">*</span> Campos obligatorios</p>
        <p className="resumen-orden" aria-live="polite">{editando ? 'Vas a guardar:' : 'Vas a crear:'} <strong>{resumenDeLaOrden(datos, lugares)}</strong></p>
        <div className="botones">
          {guardadoIncierto && <button type="button" className="boton boton-secundario" onClick={onVerProgramaciones}>
            Revisar programaciones
          </button>}
          {editando && (
            <button type="button" className="boton boton-secundario" onClick={onCancelar} disabled={guardando}>
              Cancelar edición
            </button>
          )}
          <button type="submit" className="boton-formulario boton-formulario--crear" disabled={guardando || sinLugares || guardadoIncierto || (repite && !conConexion)}>
            <Icono nombre="guardar" />
            {guardando ? 'Guardando…' : editando ? 'Guardar cambios' : repite ? 'Guardar programación' : 'Crear la orden'}
          </button>
        </div>
      </div>}
    </form>
  )
}

export default FormularioOrden
