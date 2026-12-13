import { useEffect, useMemo, useRef, useState } from 'react'
import { listarOrdenes } from '../api/ordenesTrabajo'
import { listarEstados } from '../api/estadosOrden'
import { listarPuntos } from '../api/infraestructura'
import { listarCuadrillas } from '../api/cuadrillas'
import AccesoGastoDeHoy from '../components/AccesoGastoDeHoy'
import FiltrosOrdenes from '../components/FiltrosOrdenes'
import FormularioLugarMapa from '../components/FormularioLugarMapa'
import HojaFiltrosMapa from '../components/HojaFiltrosMapa'
import Icono from '../components/Icono'
import ElegirTramo from '../components/ElegirTramo'
import ListaLugares from '../components/ListaLugares'
import MapaLugares from '../components/MapaLugares'
import PanelLugar from '../components/PanelLugar'
import PanelCalles from '../components/PanelCalles'
import PanelLuminarias, { MuestraPoste } from '../components/PanelLuminarias'
import TarjetaLugar from '../components/TarjetaLugar'
import TarjetaProximaTarea from '../components/TarjetaProximaTarea'
import usePantallaAngosta from '../hooks/usePantallaAngosta'
import useHayInternet from '../hooks/useHayInternet'
import { useColaCambios } from '../hooks/useColaCambios'
import { aplicarPendientes } from '../offline/datosCola'
import { FILTROS_ORDENES_VACIOS, filtrarOrdenes } from '../utils/filtrosOrdenes'
import { FILTROS_LUGARES_VACIOS, filtrarLugares } from '../utils/listaLugares'
import {
  COLORES_PRIORIDAD, COLOR_SIN_TRABAJOS, colorEstadoEnMapa, agruparPorLugar, geometriaEnLimites,
  limitesDe, ordenarResumenes, ordenesAbiertas,
} from '../utils/mapa'
import { PRIORIDADES } from '../utils/ordenesTrabajo'
import { separarPorZona } from '../utils/zona'
import {
  ESTADOS_LUMINARIA, antiguedadesParaFiltro, contarPorAntiguedad, esLuminaria, filtrarPorAntiguedad, filtrarPorEstado,
  luminariasConEstado, resumirLuminarias, sinLuminariasVacias,
} from '../utils/luminarias'
import { tiposParaAgregar } from '../utils/lugares'
import { numerosPorLugar, tareaEnPosicion, tareasDeCuadrilla } from '../utils/tareas'
import { callesDe, conTramos, esCalle, resumirCalles, sinCallesVacias } from '../utils/calles'
import { crucesDe, cortar, puntoEn, tocarTramo } from '../utils/tramos'
import { useSesion } from '../context/useSesion'
import { puedeAgregarLugar, puedeCargarLuminariaAFuturo, puedeVer, puedeVerCajaCompleta, tieneRol } from '../utils/permisos'
import '../estilos-mapa.css'
import '../estilos-mapa-primero.css'
import '../estilos-luminarias.css'
import '../estilos-calles.css'

const PRIORIDADES_DE_MAYOR_A_MENOR = [...PRIORIDADES].reverse()
const PESTANAS = ['todo', 'luminarias', 'calles']

// Pantalla principal de FARO (propuesta A "El mapa primero").
// Modo noche de la pestaña Luminarias: se recuerda en este navegador (si el navegador no deja guardar, dura la visita).
const CLAVE_NOCHE = 'faro-mapa-noche'
function leerModoNoche() {
  try {
    return window.localStorage.getItem(CLAVE_NOCHE) === '1'
  } catch {
    return false
  }
}

// Leyenda del mapa en el celular y la tablet: plegada (una píldora) o abierta. Se recuerda en este navegador.
const CLAVE_LEYENDA = 'faro-mapa-leyenda'
function leerLeyendaAbierta() {
  try {
    return window.localStorage.getItem(CLAVE_LEYENDA) === '1'
  } catch {
    return false
  }
}

// En la compu, tres columnas: a la izquierda la lista de lugares con sus filtros, en el centro el mapa y,
// a la derecha, la ficha del lugar elegido. La lista y el mapa muestran los mismos lugares.
// En el celular y la tablet (usePantallaAngosta): el mapa ocupa todo, "Filtros" abre una hoja con los botoncitos,
// "Lista" muestra la lista encima, al tocar un lugar sube una tarjeta desde abajo y
// "Ver ficha e historia" abre la ficha completa encima del mapa.
// params.lugarId: el lugar con el que arranca abierta la ficha (por ejemplo, al volver de "+ Nueva OT acá").
// El capataz, en el celular, arranca en "Mis tareas": solo los lugares de sus tareas, con su número, y abajo la tarjeta
// "Tu próxima tarea". Desde el mapa no se cambia ningún estado: los botones llevan a Mis tareas.
function PaginaMapa({ params, onNavegar }) {
  const { usuario } = useSesion()
  const puedeRevisar = puedeVer(usuario, 'infraestructura')
  const [lugares, setLugares] = useState([])
  const [ordenes, setOrdenes] = useState([])
  const [estados, setEstados] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [filtrosLugares, setFiltrosLugares] = useState(FILTROS_LUGARES_VACIOS) // los botoncitos
  const [filtros, setFiltros] = useState(FILTROS_ORDENES_VACIOS) // "Más filtros" (de las órdenes)
  const [modoColor, setModoColor] = useState('prioridad') // 'prioridad' o 'estado' (RNF11)
  // Pestaña del mapa: 'todo' (todos los lugares), 'luminarias' (solo luminarias y su estado: lo pidió el intendente)
  // o 'calles' (solo las calles y sus trabajos)
  const [pestana, setPestana] = useState(PESTANAS.includes(params?.pestana) ? params.pestana : 'todo')
  const [ocultos, setOcultos] = useState({}) // estados de luminaria destildados en la leyenda: { apagada: true }
  const [ocultasPorAntiguedad, setOcultasPorAntiguedad] = useState({}) // nuevas/viejas destildadas: { vieja: true }
  const [noche, setNoche] = useState(leerModoNoche) // modo noche (pestaña Luminarias)
  const [leyendaAbierta, setLeyendaAbierta] = useState(leerLeyendaAbierta) // leyenda desplegada (celular y tablet)
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false) // la hoja de "Filtros" (celular y tablet)
  const pildoraLeyenda = useRef(null) // para devolverle el foco al plegar la leyenda
  const agregarRevisado = useRef(false) // "params.agregar" se atiende una sola vez
  const [soloVisibles, setSoloVisibles] = useState(false)
  const [zonaVisible, setZonaVisible] = useState(null) // lo que se ve en el mapa en este momento
  const [lugarActivoId, setLugarActivoId] = useState(params?.lugarId ?? null) // el lugar elegido: su ficha se ve a la derecha
  const [seleccion, setSeleccion] = useState(null) // pedido de "ir a este lugar" para el mapa
  const lugarInicial = useRef(params?.lugarId ?? null) // el lugar con el que se llegó (no cambia mientras se usa la pantalla)
  // Cuadrillas, para "Asignar cuadrilla" en la ficha. Si fallan, el mapa funciona igual.
  const [cuadrillas, setCuadrillas] = useState([])
  const [cargandoCuadrillas, setCargandoCuadrillas] = useState(true)
  const [errorCuadrillas, setErrorCuadrillas] = useState(null)
  // Solo en pantallas angostas: qué se ve ('mapa' o 'lista') y si la ficha completa está abierta encima
  const angosta = usePantallaAngosta()
  const [vistaAngosta, setVistaAngosta] = useState('mapa')
  const [fichaAbierta, setFichaAbierta] = useState(false)
  // Capataz en el celular: "Mis tareas" (sus lugares numerados) o "Todo el pueblo" (el mapa de siempre)
  const esCapataz = tieneRol(usuario, 'CAPATAZ_CUADRILLA')
  const mapaDelCapataz = esCapataz && angosta
  const [vistaCapataz, setVistaCapataz] = useState('mis') // 'mis' o 'todo'
  const [indiceTarea, setIndiceTarea] = useState(0) // la tarea que muestra "Tu próxima tarea"
  const { cola, pendientes } = useColaCambios(usuario)
  const hayInternet = useHayInternet()
  // Agregar un lugar tocando el mapa (encargado y mesa de entradas)
  const puedeAgregar = puedeAgregarLugar(usuario)
  const [agregando, setAgregando] = useState(false)
  const [tipoNuevo, setTipoNuevo] = useState('ESPACIO_VERDE')
  const [puntosNuevo, setPuntosNuevo] = useState([]) // vértices tocados sobre el mapa
  const [agregandoAFuturo, setAgregandoAFuturo] = useState(false) // "Agregar luminaria a futuro" (panel de Luminarias)
  const [aviso, setAviso] = useState('') // "Se registró ..." (se borra solo a los pocos segundos)
  const hojaLugarNuevo = useRef(null) // celular: la hoja del formulario, para que el mapa no deje el pin debajo
  // "Nueva OT acá" en una calle: antes del formulario de OT se elige toda la calle o un tramo (dos toques).
  // null o { calleId, modo: 'elegir' | 'tramo', toques: [{ distancia, esquina }] }
  const [eligiendoTramo, setEligiendoTramo] = useState(null)

  function cargarDatos() {
    // Sin los tres no se puede armar el mapa: si falla uno, es un error de carga.
    return Promise.all([listarPuntos(), listarOrdenes(), listarEstados()])
      .then(([datosLugares, datosOrdenes, datosEstados]) => {
        setLugares([...datosLugares].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')))
        setOrdenes(datosOrdenes)
        setEstados(datosEstados)
        setError(null)
        // Si se llegó con un lugar elegido (buscador, "Volver al mapa"), el mapa va hacia él cuando ya están los datos
        if (lugarInicial.current != null) setSeleccion({ lugarId: lugarInicial.current, vez: 1 })
      })
      .catch((e) => {
        console.error(e)
        setError('No pudimos cargar el mapa. Revisá la conexión e intentá nuevamente.')
      })
      .finally(() => setCargando(false))
  }

  function recargar() {
    setCargando(true)
    cargarDatos()
  }

  function cargarCuadrillas() {
    return listarCuadrillas()
      .then((datos) => {
        setCuadrillas(datos)
        setErrorCuadrillas(null)
      })
      .catch((e) => {
        console.error(e)
        setErrorCuadrillas('No se pudieron cargar las cuadrillas.')
      })
      .finally(() => setCargandoCuadrillas(false))
  }

  useEffect(() => {
    cargarDatos()
    cargarCuadrillas()
  }, [])

  // Mientras se agrega un lugar (o se marca el tramo de una OT), Escape cancela (como cerrar el formulario).
  const ocupadoEnElMapa = agregando || eligiendoTramo != null
  useEffect(() => {
    if (!ocupadoEnElMapa) return
    function alApretarTecla(evento) {
      if (evento.key !== 'Escape') return
      cancelarAgregar()
      cancelarTramo()
    }
    document.addEventListener('keydown', alApretarTecla)
    return () => document.removeEventListener('keydown', alApretarTecla)
  }, [ocupadoEnElMapa])

  useEffect(() => {
    try {
      window.localStorage.setItem(CLAVE_NOCHE, noche ? '1' : '0')
    } catch {
      // sin almacenamiento (modo privado, permisos): el modo noche dura solo esta visita
    }
  }, [noche])

  useEffect(() => {
    try {
      window.localStorage.setItem(CLAVE_LEYENDA, leyendaAbierta ? '1' : '0')
    } catch {
      // sin almacenamiento (modo privado, permisos): la leyenda dura solo esta visita
    }
  }, [leyendaAbierta])

  // Si se llegó con params.agregar (desde el "+" del celular), al terminar de cargar empieza a agregar, una sola vez.
  useEffect(() => {
    if (cargando || error || agregarRevisado.current) return
    agregarRevisado.current = true
    if (params?.agregar && puedeAgregar) empezarAgregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo importa cuándo termina de cargar
  }, [cargando, error])

  // El aviso de "Se registró..." desaparece solo.
  useEffect(() => {
    if (!aviso) return
    const reloj = window.setTimeout(() => setAviso(''), 6000)
    return () => window.clearTimeout(reloj)
  }, [aviso])

  // aFuturo: solo true desde "Agregar luminaria a futuro" (el botón común no pasa nada).
  function empezarAgregar(aFuturo = false) {
    setEligiendoTramo(null)
    setAgregandoAFuturo(aFuturo)
    setLugarActivoId(null) // se cierra la ficha que estuviera abierta: en su lugar va el formulario
    setFichaAbierta(false)
    setVistaAngosta('mapa')
    setTipoNuevo(aFuturo ? 'LUMINARIA' : pestana === 'luminarias' ? 'LUMINARIA' : pestana === 'calles' ? 'CALLE' : 'ESPACIO_VERDE')
    setPuntosNuevo([])
    setAviso('')
    setAgregando(true)
  }

  function cancelarAgregar() {
    setAgregando(false)
    setPuntosNuevo([])
  }

  // El backend registró el lugar: se suma a la lista, se elige y el mapa va hacia él.
  function alGuardarLugar(creado) {
    setAgregando(false)
    setPuntosNuevo([])
    setLugares((anteriores) => [...anteriores, creado].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')))
    setLugarActivoId(creado.id)
    setSeleccion((anterior) => ({ lugarId: creado.id, vez: (anterior?.vez ?? 0) + 1 }))
    setAviso(`Se registró "${creado.nombre}".`)
  }

  // Desde "Todo el pueblo", cada tipo se termina de registrar en su pestaña del mapa.
  function alCambiarTipoNuevo(tipo) {
    setTipoNuevo(tipo)
    setPuntosNuevo([])
    if (tipo !== 'LUMINARIA') setAgregandoAFuturo(false)
    if (tipo === 'LUMINARIA' && pestana !== 'luminarias') {
      setPestana('luminarias')
      setAviso('Pasaste a la pestaña Luminarias: tocá el mapa donde está la luminaria.')
    } else if (tipo === 'CALLE' && pestana !== 'calles') {
      setPestana('calles')
      setAviso('Pasaste a la pestaña Calles: marcá el recorrido en el mapa.')
    } else if (tipo === 'ESPACIO_VERDE' && pestana !== 'todo') {
      setPestana('todo')
      setAviso('Pasaste a la pestaña Todo el pueblo: marcá el contorno del lugar.')
    }
  }

  function agregarVerticeNuevo(punto) {
    setPuntosNuevo((anteriores) => tipoNuevo === 'LUMINARIA' ? [punto] : [...anteriores, punto])
  }

  function geometriaNueva() {
    const coords = puntosNuevo.map(({ latitud, longitud }) => [longitud, latitud])
    if (tipoNuevo === 'LUMINARIA' && coords.length === 1) return { type: 'Point', coordinates: coords[0] }
    if (tipoNuevo === 'CALLE' && coords.length >= 2) return { type: 'LineString', coordinates: coords }
    if (tipoNuevo === 'ESPACIO_VERDE' && coords.length >= 3) {
      const anillo = [...coords, coords[0]]
      return { type: 'Polygon', coordinates: [anillo] }
    }
    return null
  }

  // Se asignó una cuadrilla desde la ficha: reemplazamos esa OT (cambió de estado y de cuadrilla)
  // y volvemos a pedir las cuadrillas, porque su disponibilidad pudo cambiar.
  function alAsignar(actualizada) {
    setOrdenes((anteriores) => anteriores.map((orden) => (orden.id === actualizada.id ? actualizada : orden)))
    cargarCuadrillas()
  }

  // Se recalcula solo cuando cambian los datos o los filtros: el mapa redibuja solo si cambian estas listas.
  const abiertas = useMemo(() => ordenesAbiertas(ordenes, estados), [ordenes, estados])
  const abiertasFiltradas = useMemo(() => filtrarOrdenes(abiertas, filtros), [abiertas, filtros])
  // Solo se dibujan los lugares que están en el pueblo; los mal ubicados se avisan en la lista.
  const { dentro: lugaresConUbicacion, fuera: fueraDeZona } = useMemo(() => separarPorZona(lugares), [lugares])
  const limites = useMemo(() => limitesDe(lugaresConUbicacion), [lugaresConUbicacion])
  // Todas las calles cargadas: con ellas se calculan las esquinas (tramos de las OT y "entre calles")
  const todasLasCalles = useMemo(() => lugares.filter(esCalle), [lugares])
  // Las calles con trabajos llevan el tramo de cada OT abierta (utils/calles.js → conTramos)
  const resumenes = useMemo(() => conTramos(agruparPorLugar(lugaresConUbicacion, abiertasFiltradas), todasLasCalles),
    [lugaresConUbicacion, abiertasFiltradas, todasLasCalles])
  // "Todo el pueblo" no muestra las calles ni las luminarias sin trabajos (quedan en sus pestañas), salvo la que está elegida
  const lugarActivo = lugares.find((lugar) => lugar.id === lugarActivoId)
  const calleVaciaElegida = esCalle(lugarActivo) ? lugarActivoId : null
  const luminariaVaciaElegida = esLuminaria(lugarActivo) ? lugarActivoId : null
  const enTodo = useMemo(() => sinLuminariasVacias(sinCallesVacias(resumenes, calleVaciaElegida), luminariaVaciaElegida),
    [resumenes, calleVaciaElegida, luminariaVaciaElegida])
  const enMapa = useMemo(() => filtrarLugares(enTodo, filtrosLugares), [enTodo, filtrosLugares])
  // La ficha muestra todos los trabajos abiertos del lugar, aunque "Más filtros" esconda algunos.
  const resumenesCompletos = useMemo(() => conTramos(agruparPorLugar(lugaresConUbicacion, abiertas), todasLasCalles),
    [lugaresConUbicacion, abiertas, todasLasCalles])
  // Pestaña Luminarias: el estado sale de TODAS las OT abiertas (los filtros de la otra pestaña no cuentan).
  const luminarias = useMemo(() => luminariasConEstado(resumenesCompletos), [resumenesCompletos])
  const totalesLuminarias = useMemo(() => resumirLuminarias(luminarias), [luminarias])
  const cuentaPorAntiguedad = useMemo(() => contarPorAntiguedad(luminarias), [luminarias])
  // Las dos filas de casillas se combinan: ej. solo las apagadas que son viejas
  const luminariasEnMapa = useMemo(() => filtrarPorAntiguedad(filtrarPorEstado(luminarias, ocultos), ocultasPorAntiguedad),
    [luminarias, ocultos, ocultasPorAntiguedad])
  // Pestaña Calles: igual que Luminarias, con todas las OT abiertas (los filtros de "Todo el pueblo" no cuentan).
  const calles = useMemo(() => callesDe(resumenesCompletos), [resumenesCompletos])
  const totalesCalles = useMemo(() => resumirCalles(calles), [calles])

  // Mapa del capataz: sus tareas (con los cambios hechos sin señal ya aplicados), su número en el mapa y los lugares que lo llevan
  const cuadrillaDelCapataz = usuario.cuadrillaId
  const misTareas = useMemo(
    () => (mapaDelCapataz ? tareasDeCuadrilla(aplicarPendientes(ordenes, cola, estados), estados, cuadrillaDelCapataz) : []),
    [mapaDelCapataz, ordenes, cola, estados, cuadrillaDelCapataz])
  const numeros = useMemo(() => numerosPorLugar(misTareas), [misTareas])
  const enMisTareas = mapaDelCapataz && vistaCapataz === 'mis'
  const resumenesMisTareas = useMemo(
    () => (enMisTareas ? resumenesCompletos.filter((resumen) => numeros.has(String(resumen.lugar.id))) : []),
    [enMisTareas, resumenesCompletos, numeros])
  // En "Mis tareas" el mapa siempre es el de "Todo el pueblo", aunque antes se estuviera en Luminarias o Calles
  const pestanaDelMapa = enMisTareas ? 'todo' : pestana

  const ordenados = ordenarResumenes(enMapa)
  const enLista = soloVisibles && zonaVisible
    ? ordenados.filter((resumen) => geometriaEnLimites(resumen.lugar.ubicacion, zonaVisible))
    : ordenados
  const resumenActivo = resumenesCompletos.find((resumen) => resumen.lugar.id === lugarActivoId) ?? null
  // Marcar el tramo: la calle, sus esquinas (con TODAS las calles cargadas, aunque haya filtros) y lo que dibuja el mapa.
  const calleDelTramo = eligiendoTramo ? lugares.find((lugar) => lugar.id === eligiendoTramo.calleId) ?? null : null
  const crucesDelTramo = useMemo(() => (calleDelTramo ? crucesDe(calleDelTramo, todasLasCalles) : []), [calleDelTramo, todasLasCalles])
  const toquesDelTramo = eligiendoTramo?.toques
  const modoDelTramo = eligiendoTramo?.modo
  const tramoEnMapa = useMemo(() => {
    if (!calleDelTramo) return null
    const toques = (toquesDelTramo ?? []).map((toque) => ({ ...toque, punto: puntoEn(calleDelTramo, toque.distancia) }))
    const vistaPrevia = toques.length === 2 ? cortar(calleDelTramo, toques[0].distancia, toques[1].distancia) : null
    return { calle: calleDelTramo, cruces: crucesDelTramo, modo: modoDelTramo, toques, vistaPrevia }
  }, [calleDelTramo, crucesDelTramo, modoDelTramo, toquesDelTramo])
  const filtrosActivos = Object.values(filtros).filter((valor) => valor !== '').length + (soloVisibles ? 1 : 0)
  const estadosAbiertos = estados.filter((estado) => !estado.cierre) // el mapa solo muestra trabajos abiertos

  // Elegido desde la lista: además de abrir la ficha, el mapa va hacia el lugar.
  // En el celular se vuelve al mapa y sube la tarjeta del lugar.
  function elegirDesdeLista(lugarId) {
    cancelarAgregar()
    setEligiendoTramo(null)
    setLugarActivoId(lugarId)
    setSeleccion((anterior) => ({ lugarId, vez: (anterior?.vez ?? 0) + 1 }))
    setVistaAngosta('mapa')
    setFichaAbierta(false)
  }

  // Tocado en el mapa
  function elegirEnMapa(lugarId) {
    setLugarActivoId(lugarId)
    setFichaAbierta(false)
  }

  // ‹ › de "Tu próxima tarea": cambia la tarea y el mapa va a su lugar (sin abrir la ficha)
  function cambiarTarea(nuevo) {
    const { tarea, numero } = tareaEnPosicion(misTareas, nuevo)
    if (!tarea) return
    setIndiceTarea(numero - 1)
    const lugar = lugares.find((item) => String(item.id) === String(tarea.lugarId))
    if (lugar) setSeleccion((anterior) => ({ lugarId: lugar.id, vez: (anterior?.vez ?? 0) + 1 }))
  }

  function elegirVistaCapataz(vista) {
    if (vista === vistaCapataz) return
    setVistaCapataz(vista)
    if (vista === 'mis') setFiltrosAbiertos(false)
  }

  // La "X" de la ficha: en la compu la cierra; en el celular vuelve a la tarjeta
  function cerrarFicha() {
    if (angosta) setFichaAbierta(false)
    else setLugarActivoId(null)
  }

  function abrirFichaCompleta() {
    setFichaAbierta(true)
    // El foco va al nombre del lugar en la ficha (para teclado y lector de pantalla)
    requestAnimationFrame(() => document.getElementById('titulo-panel-lugar')?.focus())
  }

  // Cambiar de pestaña. Si el lugar elegido no está en el mapa de la pestaña nueva (por ejemplo, una plaza
  // al pasar a Luminarias o a Calles), se cierra su ficha.
  function cambiarPestana(nueva) {
    if (nueva === pestana) return
    setPestana(nueva)
    setFiltrosAbiertos(false)
    if (nueva === 'luminarias') setEligiendoTramo(null) // en Luminarias no hay calles
    const lugar = resumenActivo?.lugar
    const noEsta = (nueva === 'luminarias' && !esLuminaria(lugar)) || (nueva === 'calles' && !esCalle(lugar))
    if (lugar && noEsta) {
      setLugarActivoId(null)
      setFichaAbierta(false)
    }
  }

  const verHistoria = (lugarId) => onNavegar('ficha', { lugarId })
  // Desde la pestaña Luminarias la OT arranca como "Alumbrado". "Volver al mapa" vuelve a la misma pestaña.
  // extra: lo que se eligió en el mapa para una calle (tramo, calleEntre1, calleEntre2).
  const irAlFormulario = (lugarId, extra = {}) => onNavegar('ordenes', pestana === 'luminarias'
    ? { lugarId, desde: 'mapa', tipo: 'ALUMBRADO', pestana: 'luminarias' }
    : pestana === 'calles' ? { lugarId, desde: 'mapa', pestana: 'calles', ...extra } : { lugarId, desde: 'mapa', ...extra })

  // "+ Nueva OT acá": en una calle primero se pregunta dónde es el trabajo; en el resto va directo al formulario.
  function nuevaOrden(lugarId) {
    const lugar = lugares.find((item) => item.id === lugarId)
    if (!esCalle(lugar) || lugar.ubicacion?.type !== 'LineString') {
      irAlFormulario(lugarId)
      return
    }
    cancelarAgregar()
    setFichaAbierta(false)
    setVistaAngosta('mapa')
    setAviso('')
    setEligiendoTramo({ calleId: lugarId, modo: 'elegir', toques: [] })
  }

  // Cancelar: vuelve la ficha (o la tarjeta, en el celular) de la calle, que sigue elegida.
  function cancelarTramo() {
    setEligiendoTramo(null)
  }

  const cambiarTramo = (cambios) => setEligiendoTramo((anterior) => (anterior ? { ...anterior, ...cambios } : anterior))

  function tocarEnTramo(punto) {
    if (!eligiendoTramo || eligiendoTramo.modo !== 'tramo' || !calleDelTramo) return
    const resultado = tocarTramo(calleDelTramo, crucesDelTramo, eligiendoTramo.toques, punto)
    cambiarTramo({ toques: resultado.toques })
    setAviso(resultado.aviso)
  }

  function seguirConTramo(pedido) {
    const calleId = eligiendoTramo.calleId
    setEligiendoTramo(null)
    irAlFormulario(calleId, pedido ? { tramo: pedido.tramo, calleEntre1: pedido.calleEntre1, calleEntre2: pedido.calleEntre2 } : {})
  }

  // Se cambió el estado de una luminaria desde su ficha: se reemplaza el lugar y el mapa se redibuja.
  function alActualizarLugar(actualizado) {
    setLugares((anteriores) => anteriores.map((lugar) => (lugar.id === actualizado.id ? actualizado : lugar)))
  }

  function verTodos() {
    setFiltrosLugares(FILTROS_LUGARES_VACIOS)
    setFiltros(FILTROS_ORDENES_VACIOS)
    setSoloVisibles(false)
  }

  let mensajeVacio
  if (lugares.length === 0) {
    mensajeVacio = {
      titulo: 'Todavía no hay lugares registrados',
      texto: puedeRevisar ? 'Registralos en Infraestructura para verlos en el mapa.' : 'Consultá al encargado para registrar los lugares del municipio.',
      accion: puedeRevisar ? { texto: 'Ir a Infraestructura', alHacer: () => onNavegar('infraestructura') } : undefined,
    }
  } else if (resumenes.length === 0) {
    mensajeVacio = { titulo: 'Ningún lugar tiene la ubicación dentro del pueblo',
      texto: puedeRevisar ? 'Revisá las coordenadas en Infraestructura.' : 'Consultá al encargado para revisar las ubicaciones.' }
  } else if (enTodo.length === 0) {
    mensajeVacio = { titulo: 'No hay trabajos abiertos en el pueblo',
      texto: 'Las luminarias y las calles sin trabajos se ven en sus pestañas del mapa.' }
  } else if (enMapa.length === 0) {
    mensajeVacio = {
      titulo: 'Ningún lugar coincide con los filtros',
      texto: 'Probá apagando algún botoncito o limpiando "Más filtros".',
      accion: { texto: 'Ver todos los lugares', alHacer: verTodos },
    }
  } else {
    mensajeVacio = { titulo: 'No hay lugares en la zona que se ve', texto: 'Alejá el mapa para ver más lugares.' }
  }

  const mostrarTarjeta = !ocupadoEnElMapa && angosta && resumenActivo && !fichaAbierta
  const mostrarPanel = !ocupadoEnElMapa && resumenActivo && (!angosta || fichaAbierta)
  const conHoja = agregando || calleDelTramo != null // el formulario o "¿Dónde es el trabajo?" en lugar de la ficha
  let clase = 'pantalla-mapa'
  if (angosta) clase += ` pantalla-mapa-angosta vista-${vistaAngosta}${mostrarTarjeta || conHoja ? ' con-tarjeta' : ''}${agregando ? ' agregando-lugar' : ''}${calleDelTramo ? ' eligiendo-tramo' : ''}`
  else if (resumenActivo || conHoja) clase += ' pantalla-mapa-con-ficha'
  if (calleDelTramo && !angosta) clase += ' eligiendo-tramo'
  if (pestanaDelMapa === 'luminarias') clase += ' pantalla-mapa-luminarias'
  const conSegmento = mapaDelCapataz && !cargando && !error
  // Aviso de señal del capataz: sin señal, o con cambios hechos sin señal que todavía no se enviaron
  let textoSenal = ''
  if (!hayInternet) {
    textoSenal = 'Sin señal' + (pendientes > 0 ? ` · ${pendientes} ${pendientes === 1 ? 'guardado' : 'guardados'} en el celular` : '')
  } else if (pendientes > 0) {
    textoSenal = `${pendientes} ${pendientes === 1 ? 'cambio' : 'cambios'} por enviar`
  }
  if (conSegmento) clase += ` con-segmento${textoSenal ? ' con-aviso-senal' : ''}${enMisTareas ? ' en-mis-tareas' : ''}`
  const cantidadFiltros = (filtrosLugares.conTrabajos ? 1 : 0) + filtrosLugares.tipos.length // los prendidos en "Filtros"
  const mostrarLeyenda = (!angosta || leyendaAbierta) && !enMisTareas // en la compu siempre; en el celular y la tablet, si está desplegada (y no en "Mis tareas")
  const TITULOS_MAPA = { todo: 'Mapa de lugares', luminarias: 'Mapa de luminarias', calles: 'Mapa de calles' }
  const TEXTO_AGREGAR = { todo: 'Agregar lugar', luminarias: 'Agregar luminaria', calles: 'Agregar calle' }

  const botonNoche = pestana === 'luminarias' && !cargando && !error && (
    <button type="button" className={puedeAgregar ? 'boton-modo-noche' : 'boton-modo-noche boton-modo-noche-arriba'}
      aria-pressed={noche} onClick={() => setNoche((anterior) => !anterior)}>
      <Icono nombre={noche ? 'sol' : 'luna'} />{noche ? 'Modo día' : 'Modo noche'}
    </button>
  )
  const botonAgregar = puedeAgregar && !ocupadoEnElMapa && !cargando && !error && (
    <button type="button" className="boton boton-primario boton-agregar-lugar" onClick={() => empezarAgregar()}>
      <Icono nombre="agregar" />{TEXTO_AGREGAR[pestana]}
    </button>
  )
  // Colores de la píldora de la leyenda (solo decorativos: el texto dice qué son)
  const coloresPildora = pestana === 'luminarias'
    ? ESTADOS_LUMINARIA.map((estado) => estado.color)
    : [...PRIORIDADES_DE_MAYOR_A_MENOR.map((prioridad) => COLORES_PRIORIDAD[prioridad.valor]), COLOR_SIN_TRABAJOS]
  const botonOcultarLeyenda = angosta && (
    <button type="button" className="boton-ocultar-leyenda" aria-expanded={true} aria-controls="leyenda-mapa"
      onClick={() => { setLeyendaAbierta(false); requestAnimationFrame(() => pildoraLeyenda.current?.focus()) }}>
      <Icono nombre="cerrar" />Ocultar colores
    </button>
  )

  return (
    <div className={clase}>
      {/* En el celular, mientras se ve el mapa, la lista (con su título) está escondida: el título queda para lectores */}
      {angosta && vistaAngosta === 'mapa' && <h1 className="solo-lectores">{enMisTareas ? 'Mapa de mis tareas' : TITULOS_MAPA[pestana]}</h1>}
      {cargando || error ? (
        <section className="columna-lugares" aria-labelledby="titulo-lugares" aria-busy={cargando}>
          <div className="lugares-encabezado">
            <div className="lugares-titulo"><h1 id="titulo-lugares">Lugares</h1></div>
          </div>
          {cargando && (
            <div className="estado-listado" role="status">
              <span className="indicador-carga" aria-hidden="true" />
              <p>Cargando los lugares…</p>
            </div>
          )}
          {error && (
            <div className="mensaje mensaje-error" role="alert">
              <div><strong>No se pudo completar la operación</strong><p>{error}</p></div>
              <button type="button" className="boton boton-secundario" onClick={recargar}>Volver a cargar</button>
            </div>
          )}
        </section>
      ) : pestana === 'luminarias' ? (
        <PanelLuminarias items={luminarias} totales={totalesLuminarias} lugarActivoId={lugarActivoId} onElegir={elegirDesdeLista}
          onAgregarAFuturo={puedeCargarLuminariaAFuturo(usuario) ? () => empezarAgregar(true) : undefined} />
      ) : pestana === 'calles' ? (
        <PanelCalles calles={calles} totales={totalesCalles} modoColor={modoColor} lugarActivoId={lugarActivoId} onElegir={elegirDesdeLista} />
      ) : (
        <ListaLugares resumenes={enLista} total={enTodo.length}
          filtros={filtrosLugares} onCambiarFiltros={setFiltrosLugares}
          lugarActivoId={lugarActivoId} onElegir={elegirDesdeLista} mensajeVacio={mensajeVacio}
          fueraDeZona={fueraDeZona} onRevisarFuera={puedeRevisar ? () => onNavegar('infraestructura') : undefined}>
          {/* Los filtros de órdenes de siempre, plegados para que no tapen la lista */}
          <details className="mas-filtros">
            <summary>
              Más filtros
              {filtrosActivos > 0 && (
                <span className="filtros-activos">{filtrosActivos} {filtrosActivos === 1 ? 'activo' : 'activos'}</span>
              )}
            </summary>
            <FiltrosOrdenes filtros={filtros} lugares={lugares} estados={estadosAbiertos}
              onCambiar={setFiltros} onLimpiar={() => setFiltros(FILTROS_ORDENES_VACIOS)} />
            <label className="opcion-simple">
              <input type="checkbox" checked={soloVisibles} onChange={(evento) => setSoloVisibles(evento.target.checked)} />
              La lista muestra solo lo que se ve en el mapa
            </label>
          </details>
        </ListaLugares>
      )}

      <section className="columna-mapa" aria-label="Mapa de Estación General Paz">
        <MapaLugares resumenes={enMisTareas ? resumenesMisTareas : pestana === 'calles' ? calles : enMapa} modoColor={modoColor} limites={limites} seleccion={seleccion}
          onSeleccionar={elegirEnMapa} onLimites={setZonaVisible}
          agregando={agregando} tipoNuevo={tipoNuevo} puntosNuevo={puntosNuevo} onElegirPunto={agregarVerticeNuevo}
          hojaAbajo={angosta ? hojaLugarNuevo : null} pestana={pestanaDelMapa} luminarias={luminariasEnMapa} noche={noche}
          tramo={tramoEnMapa} onTocarTramo={tocarEnTramo} numeros={enMisTareas ? numeros : undefined} />

        {/* Capataz en el celular: arriba de todo, "Mis tareas" o "Todo el pueblo", y debajo el aviso de señal */}
        {conSegmento && (
          <div className="segmento-capataz" role="group" aria-label="Qué ver en el mapa">
            <button type="button" aria-pressed={vistaCapataz === 'mis'} onClick={() => elegirVistaCapataz('mis')}>Mis tareas</button>
            <button type="button" aria-pressed={vistaCapataz === 'todo'} onClick={() => elegirVistaCapataz('todo')}>Todo el pueblo</button>
          </div>
        )}
        {mapaDelCapataz && (
          <p className="aviso-senal" role="status">
            {textoSenal && <><Icono nombre={hayInternet ? 'historial' : 'atencion'} />{textoSenal}</>}
          </p>
        )}

        {/* Pestañas arriba del mapa: todos los lugares, solo las luminarias o solo las calles */}
        {!cargando && !error && !enMisTareas && (
          <div className="pestanas-mapa" role="tablist" aria-label="Qué mostrar en el mapa">
            <button type="button" role="tab" aria-selected={pestana === 'todo'}
              className={pestana === 'todo' ? 'pestana-mapa pestana-mapa-activa' : 'pestana-mapa'} onClick={() => cambiarPestana('todo')}>
              <Icono nombre="mapa" />Todo el pueblo
            </button>
            <button type="button" role="tab" aria-selected={pestana === 'luminarias'}
              className={pestana === 'luminarias' ? 'pestana-mapa pestana-mapa-activa' : 'pestana-mapa'} onClick={() => cambiarPestana('luminarias')}>
              <Icono nombre="luminaria" />Luminarias
            </button>
            <button type="button" role="tab" aria-selected={pestana === 'calles'}
              className={pestana === 'calles' ? 'pestana-mapa pestana-mapa-activa' : 'pestana-mapa'} onClick={() => cambiarPestana('calles')}>
              <Icono nombre="calle" />Calles
            </button>
          </div>
        )}

        {/* Pestaña Luminarias: modo noche (mapa oscuro; las que funcionan tiran luz). En el celular va en la fila de controles. */}
        {!angosta && botonNoche}

        {/* Encargado y mesa de entradas: agregar un lugar tocando el mapa (sin escribir coordenadas).
            En el celular y la tablet va en la fila de controles. */}
        {!angosta && botonAgregar}

        {/* Solo el encargado y solo en la compu (en celular y tablet no hay lugar: ahí se entra por el menú) */}
        {puedeVerCajaCompleta(usuario) && !angosta && !ocupadoEnElMapa && !cargando && !error && (
          <AccesoGastoDeHoy variante="mapa" onAbrir={() => onNavegar('gastoDiario')} />
        )}

        <p className="aviso-mapa" role="status" aria-live="polite" hidden={!aviso}>
          {aviso && <><Icono nombre="guardar" />{aviso}</>}
        </p>

        {/* Celular y tablet: una fila debajo de las pestañas. A la izquierda "Filtros" (y modo noche o "Agregar", según el ancho)
            y a la derecha "Lista". Mientras se agrega un lugar o se marca un tramo no se muestra. */}
        {angosta && !ocupadoEnElMapa && !cargando && !error && !enMisTareas && (
          <div className="controles-mapa">
            {pestana === 'todo' && (
              <button type="button" className="boton-flotante boton-filtros" aria-haspopup="dialog"
                aria-label={cantidadFiltros > 0 ? `Filtros, ${cantidadFiltros} ${cantidadFiltros === 1 ? 'activo' : 'activos'}` : undefined}
                onClick={() => setFiltrosAbiertos(true)}>
                <Icono nombre="filtro" />{cantidadFiltros > 0 ? `Filtros (${cantidadFiltros})` : 'Filtros'}
              </button>
            )}
            {botonNoche}
            {botonAgregar}
            <button type="button" className="boton-flotante boton-ver-lista" onClick={() => setVistaAngosta('lista')}>
              <Icono nombre="lista" />{pestana === 'luminarias' ? 'Ver resumen' : 'Lista'}
            </button>
          </div>
        )}

        {/* Celular y tablet: la leyenda plegada es una píldora; con la tarjeta abierta se esconde */}
        {angosta && !leyendaAbierta && !cargando && !error && !enMisTareas && (
          <button ref={pildoraLeyenda} type="button" className="boton-flotante boton-leyenda"
            aria-expanded={false} aria-controls="leyenda-mapa" onClick={() => setLeyendaAbierta(true)}>
            <span className="puntos-leyenda" aria-hidden="true">
              {coloresPildora.map((color) => <span key={color} className="punto-leyenda" style={{ background: color }} />)}
            </span>
            Qué es cada color
          </button>
        )}

        {/* Leyenda sobre el mapa. Pestaña Luminarias: el dibujo de cada estado. Si no: qué significa cada color.
            En el celular y la tablet solo se ve desplegada (con "Ocultar colores"). */}
        {mostrarLeyenda && pestana === 'luminarias' ? (
          <div id={angosta ? 'leyenda-mapa' : undefined} className="leyenda-flotante leyenda-luminarias">
            {botonOcultarLeyenda}
            {/* La leyenda también filtra: destildar un estado lo saca del mapa (los conteos no cambian) */}
            <fieldset className="leyenda-filtro">
              <legend className="leyenda-titulo">Mostrar en el mapa</legend>
              <ul className="leyenda">
                {ESTADOS_LUMINARIA.map((estado) => (
                  <li key={estado.clave}>
                    <label className="leyenda-casilla" title={estado.descripcion}>
                      <input type="checkbox" checked={!ocultos[estado.clave]}
                        onChange={(evento) => setOcultos((anteriores) => ({ ...anteriores, [estado.clave]: !evento.target.checked }))} />
                      <MuestraPoste estado={estado.clave} />
                      {estado.nombre} <span className="leyenda-cantidad">({totalesLuminarias.cuenta[estado.clave]})</span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
            {/* Segunda fila: nuevas (lámpara blanca) y viejas (lámpara naranja). "Sin marcar" solo si hay alguna. */}
            <fieldset className="leyenda-filtro">
              <legend className="solo-lectores">Nuevas o viejas</legend>
              <ul className="leyenda">
                {antiguedadesParaFiltro(cuentaPorAntiguedad).map((antiguedad) => (
                  <li key={antiguedad.clave}>
                    <label className="leyenda-casilla" title={antiguedad.descripcion}>
                      <input type="checkbox" checked={!ocultasPorAntiguedad[antiguedad.clave]}
                        onChange={(evento) => setOcultasPorAntiguedad((anteriores) => ({ ...anteriores, [antiguedad.clave]: !evento.target.checked }))} />
                      <MuestraPoste estado="funciona" antiguedad={antiguedad.clave} />
                      {antiguedad.plural} <span className="leyenda-cantidad">({cuentaPorAntiguedad[antiguedad.clave]})</span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
            <p className="leyenda-ayuda">De lejos cada luminaria es un puntito de su color: acercate para ver los postes. Se actualiza solo con las OT.</p>
          </div>
        ) : mostrarLeyenda && (
          <div id={angosta ? 'leyenda-mapa' : undefined} className="leyenda-flotante">
            {botonOcultarLeyenda}
            <fieldset className="opciones-radio">
              <legend>Colorear por</legend>
              <label>
                <input type="radio" name="modo-color" value="prioridad" checked={modoColor === 'prioridad'}
                  onChange={() => setModoColor('prioridad')} />
                Prioridad
              </label>
              <label>
                <input type="radio" name="modo-color" value="estado" checked={modoColor === 'estado'}
                  onChange={() => setModoColor('estado')} />
                Estado
              </label>
            </fieldset>
            <ul className="leyenda" aria-label="Significado de los colores del mapa">
              {modoColor === 'prioridad'
                ? PRIORIDADES_DE_MAYOR_A_MENOR.map((prioridad) => (
                  <li key={prioridad.valor}>
                    <span className="leyenda-color" style={{ background: COLORES_PRIORIDAD[prioridad.valor] }} aria-hidden="true" />
                    {prioridad.etiqueta}
                  </li>
                ))
                : estadosAbiertos.map((estado) => (
                  <li key={estado.id}>
                    <span className="leyenda-color" style={{ background: colorEstadoEnMapa(estado) }} aria-hidden="true" />
                    {estado.nombre}
                  </li>
                ))}
              <li>
                <span className="leyenda-color" style={{ background: COLOR_SIN_TRABAJOS }} aria-hidden="true" />
                Sin trabajos
              </li>
            </ul>
            {/* El texto explica cómo leer los colores en Todo el pueblo y en Calles. */}
            {(pestana === 'todo' || pestana === 'calles') && <>
              <p className="leyenda-ayuda">
                {modoColor === 'prioridad'
                  ? pestana === 'calles' ? 'El color indica la prioridad de la OT más urgente de cada calle.' : 'Cuanto más urgente, más grande es la marca.'
                  : 'El color indica el estado actual del trabajo abierto.'}
              </p>
              {/* Los círculos con ícono (MapaLugares.jsx) salen con zoom 16 o más; el borde usa el mismo criterio que el color */}
              <p className="leyenda-ayuda">
                {modoColor === 'prioridad' ? 'Ícono: tipo de trabajo · borde: prioridad' : 'Ícono: tipo de trabajo · borde: estado'} (de cerca)
              </p>
            </>}
          </div>
        )}
      </section>

      {/* Celular y tablet: la hoja con los botoncitos para filtrar (solo en "Todo el pueblo") */}
      {angosta && pestana === 'todo' && filtrosAbiertos && !enMisTareas && (
        <HojaFiltrosMapa filtros={filtrosLugares} cantidad={cantidadFiltros} onCambiar={setFiltrosLugares}
          onCerrar={() => setFiltrosAbiertos(false)} />
      )}

      {angosta && vistaAngosta === 'lista' && (
        <button type="button" className="boton-flotante boton-ver-mapa" onClick={() => setVistaAngosta('mapa')}>
          <Icono nombre="mapa" />Ver mapa
        </button>
      )}

      {/* Agregar un lugar: el formulario ocupa el lugar de la ficha (compu) o sube desde abajo (celular) */}
      {agregando && (
        <div ref={hojaLugarNuevo} className={angosta ? 'hoja-lugar-nuevo' : 'contenedor-lugar-nuevo'}>
          {/* Pestaña Luminarias: se registra una luminaria; "Todo el pueblo": un lugar, una calle o una luminaria */}
          <FormularioLugarMapa key={`${pestana}-${tipoNuevo}-${agregandoAFuturo}`} tipo={tipoNuevo} puntos={puntosNuevo}
            geometria={geometriaNueva()} onCambiarTipo={alCambiarTipoNuevo}
            onDeshacerPunto={() => setPuntosNuevo((anteriores) => anteriores.slice(0, -1))}
            onGuardado={alGuardarLugar} onCancelar={cancelarAgregar}
            tipos={tiposParaAgregar('todo')}
            permitirAFuturo={puedeCargarLuminariaAFuturo(usuario)} aFuturo={agregandoAFuturo} />
        </div>
      )}

      {/* "Nueva OT acá" en una calle: ¿toda la calle o un tramo? (en el lugar de la ficha, o desde abajo en el celular) */}
      {calleDelTramo && (
        <div ref={hojaLugarNuevo} className={angosta ? 'hoja-lugar-nuevo' : 'contenedor-lugar-nuevo'}>
          <ElegirTramo calle={calleDelTramo} cruces={crucesDelTramo} modo={eligiendoTramo.modo} toques={eligiendoTramo.toques}
            onTodaLaCalle={() => seguirConTramo(null)}
            onUnTramo={() => cambiarTramo({ modo: 'tramo', toques: [] })}
            onVolver={() => { cambiarTramo({ modo: 'elegir', toques: [] }); setAviso('') }}
            onDeshacer={() => cambiarTramo({ toques: eligiendoTramo.toques.slice(0, -1) })}
            onElegirOtraVez={() => { cambiarTramo({ toques: [] }); setAviso('') }}
            onSeguir={seguirConTramo} onCancelar={cancelarTramo} />
        </div>
      )}

      {/* Capataz, "Mis tareas": la próxima tarea abajo (si no hay otra tarjeta o la ficha encima). Solo navega a Mis tareas. */}
      {enMisTareas && !cargando && !error && !mostrarTarjeta && !mostrarPanel && (
        <TarjetaProximaTarea tareas={misTareas} indice={indiceTarea} estados={estados}
          sinCuadrilla={cuadrillaDelCapataz == null || cuadrillaDelCapataz === ''}
          onCambiarIndice={cambiarTarea} onVerTodo={() => setVistaCapataz('todo')}
          onVerTarea={(orden) => onNavegar('tareas', { ordenId: orden.id, vez: Date.now() })}
          onAccion={(orden, estado) => onNavegar('tareas', { ordenId: orden.id, accion: estado.id, vez: Date.now() })} />
      )}

      {mostrarTarjeta && (
        <TarjetaLugar key={resumenActivo.lugar.id} resumen={resumenActivo}
          onCerrar={() => setLugarActivoId(null)} onVerFicha={abrirFichaCompleta} onNuevaOrden={nuevaOrden} />
      )}

      {/* key: al elegir otro lugar, el panel arranca de cero (se vuelve a pedir su historia) */}
      {mostrarPanel && (
        <PanelLugar key={resumenActivo.lugar.id} resumen={resumenActivo}
          onCerrar={cerrarFicha} onVerHistoria={verHistoria} onNuevaOrden={nuevaOrden}
          asignacion={{ estados, cuadrillas, cargandoCuadrillas, errorCuadrillas, onAsignada: alAsignar }}
          onLugarActualizado={alActualizarLugar} />
      )}
    </div>
  )
}

export default PaginaMapa
