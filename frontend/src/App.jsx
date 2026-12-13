import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import Icono from './components/Icono'
import Buscador from './components/Buscador'
import MenuDesplegable from './components/MenuDesplegable'
import BarraUsuario from './components/BarraUsuario'
import BotonAyuda from './components/BotonAyuda'
import BotonTema from './components/BotonTema'
import RutaProtegida from './components/RutaProtegida'
import AvisoVersionNueva from './components/AvisoVersionNueva'
import { useSesion } from './context/useSesion'
import useEsCelular from './hooks/useEsCelular'
import { inicioDe, puedeAgregarLugar, puedeVer, tieneRol } from './utils/permisos'
import PaginaInfraestructura from './pages/PaginaInfraestructura'
import PaginaLuminarias from './pages/PaginaLuminarias'
import PaginaOrdenes from './pages/PaginaOrdenes'
import PaginaAsignacion from './pages/PaginaAsignacion'
import PaginaMapa from './pages/PaginaMapa'
import PaginaFichaLugar from './pages/PaginaFichaLugar'
import PaginaMisTareas from './pages/PaginaMisTareas'
import PaginaUsuarios from './pages/PaginaUsuarios'
import PaginaMantenimiento from './pages/PaginaMantenimiento'
import PaginaAuditoria from './pages/PaginaAuditoria'
import PaginaGastoDiario from './pages/PaginaGastoDiario'
import { MAS, NUEVO, SECCIONES, destinoDeNuevo, esPantallaCompleta, opcionesNuevo, tituloDe } from './utils/navegacion'
import { ayudaPara } from './utils/ayuda'
import { iniciarSincronizacion } from './offline/sincronizar'
import './App.css'
import './estilos-navegacion.css'

// Reportes se baja recién al abrirla: trae Recharts (~100 KB) y solo la usa el encargado del corralón.
const PaginaReportes = lazy(() => import('./pages/PaginaReportes'))

// Qué pantalla se dibuja para cada clave. El orden del menú y los nombres están en utils/navegacion.js.
// Para agregar una pantalla nueva: sumarla acá y en utils/navegacion.js.
const PAGINAS = {
  infraestructura: PaginaInfraestructura,
  luminarias: PaginaLuminarias,
  ordenes: PaginaOrdenes,
  asignacion: PaginaAsignacion,
  mapa: PaginaMapa,
  ficha: PaginaFichaLugar,
  tareas: PaginaMisTareas,
  usuarios: PaginaUsuarios,
  mantenimiento: PaginaMantenimiento,
  auditoria: PaginaAuditoria,
  reportes: PaginaReportes,
  gastoDiario: PaginaGastoDiario,
}

function Aplicacion() {
  const { usuario } = useSesion()
  const esCelular = useEsCelular()
  // Solo celular: el buscador se abre desde la lupa y la ayuda desde el menú del avatar
  const [buscando, setBuscando] = useState(false)
  const [ayudaAbierta, setAyudaAbierta] = useState(false)
  const refAvatar = useRef(null)
  const refLupa = useRef(null)
  // Qué pantalla se está mostrando y con qué datos (params: ej. { lugarId: 3 } para abrir la ficha de un lugar)
  const [vista, setVista] = useState({ clave: inicioDe(usuario), params: {} })
  const paginaActual = puedeVer(usuario, vista.clave) ? vista.clave : inicioDe(usuario)
  // Al cambiar de pantalla se cierran la ayuda y el buscador del celular
  const [paginaPrevia, setPaginaPrevia] = useState(paginaActual)
  if (paginaPrevia !== paginaActual) {
    setPaginaPrevia(paginaActual)
    setAyudaAbierta(false)
    setBuscando(false)
  }
  const Componente = PAGINAS[paginaActual]
  const completa = esPantallaCompleta(paginaActual) // el mapa ocupa todo, sin márgenes ni pie de página
  const esCapataz = tieneRol(usuario, 'CAPATAZ_CUADRILLA')
  const secciones = SECCIONES.filter((seccion) => puedeVer(usuario, seccion.clave))
  if (esCapataz) secciones.unshift({ clave: 'tareas', titulo: 'Mis tareas', icono: 'tareas' })
  const mas = MAS.filter((seccion) => puedeVer(usuario, seccion.clave) && !(esCapataz && seccion.clave === 'tareas'))
  const nuevas = NUEVO.filter((seccion) => puedeVer(usuario, seccion.clave))
  const estaEnMas = mas.some((seccion) => seccion.clave === paginaActual)

  // El nombre de la pestaña del navegador acompaña a la pantalla: "Trabajos | FARO"
  useEffect(() => {
    document.title = `${tituloDe(paginaActual)} | FARO`
  }, [paginaActual])

  // Lo que se hizo sin señal se manda solo: al entrar, cuando vuelve la red y al volver a la pestaña.
  // Devuelve la función que lo apaga: React la llama al cerrar sesión (y así nunca se manda con otra cuenta).
  useEffect(() => iniciarSincronizacion(usuario), [usuario])

  // Las pantallas reciben "onNavegar" para llevar al usuario a otra pantalla: onNavegar('ficha', { lugarId: 3 })
  function navegar(clave, params = {}) {
    if (!puedeVer(usuario, clave)) return
    setVista({ clave, params })
    document.getElementById('contenido')?.focus() // el foco va al contenido nuevo (accesibilidad)
    window.scrollTo(0, 0) // la pantalla nueva empieza desde arriba
  }

  // Cierra el buscador del celular y devuelve el foco a la lupa (que recién ahora se vuelve a mostrar)
  function cerrarBuscador() {
    setBuscando(false)
    requestAnimationFrame(() => refLupa.current?.focus())
  }

  function irA(evento, clave) {
    evento.preventDefault() // evita el salto del enlace: cambiamos de pantalla nosotros
    navegar(clave)
  }

  return (
    <div className={completa ? 'aplicacion aplicacion-completa' : 'aplicacion'}>
      <a className="saltar-contenido" href="#contenido">Saltar al contenido</a>

      <header className={esCelular && buscando ? 'barra-superior barra-app buscando' : 'barra-superior barra-app'}>
        <a className="marca" href="#contenido" aria-label="FARO, volver al mapa de Todo el pueblo"
          onClick={(evento) => {
            evento.preventDefault()
            navegar('mapa', { pestana: 'todo', vez: Date.now() })
          }}>
          <img src="/logo-faro.png" alt="" className="marca-logo" width="40" height="40" />
          <div>
            <span className="marca-nombre">FARO</span>
            <span className="marca-lugar">Estación General Paz</span>
          </div>
        </a>

        {/* Elegir un lugar o un trabajo lleva al mapa con ese lugar elegido.
            "vez" cambia en cada búsqueda: así el mapa se vuelve a armar aunque ya se esté viendo.
            En el celular el buscador se abre con la lupa y se cierra al elegir. */}
        {!esCelular && <Buscador onElegirLugar={(lugarId) => navegar('mapa', { lugarId, vez: Date.now() })} />}
        {esCelular && buscando && (
          <Buscador enfocarAlAbrir onCerrar={cerrarBuscador}
            onElegirLugar={(lugarId) => {
              // Sin devolver el foco a la lupa: navegar() ya lo lleva al contenido (el lugar elegido)
              setBuscando(false)
              navegar('mapa', { lugarId, vez: Date.now() })
            }} />
        )}
        {esCelular && !buscando && (
          <button ref={refLupa} type="button" className="boton-lupa" aria-label="Buscar un lugar, una calle o un trabajo"
            onClick={() => setBuscando(true)}>
            <Icono nombre="buscar" />
          </button>
        )}

        <nav className="nav-secciones" aria-label="Secciones">
          {secciones.map((seccion) => (
            <a key={seccion.clave} href="#contenido"
              className={seccion.clave === paginaActual ? 'nav-enlace nav-enlace-activo' : 'nav-enlace'}
              aria-current={seccion.clave === paginaActual ? 'page' : undefined}
              onClick={(evento) => irA(evento, seccion.clave)}>
              {seccion.titulo}
            </a>
          ))}
          {mas.length > 0 && <MenuDesplegable opciones={mas} claveActual={paginaActual} onElegir={(clave) => navegar(clave)}
            claseBoton={estaEnMas ? 'nav-enlace nav-enlace-activo' : 'nav-enlace'}
            contenidoBoton={<>Más<Icono nombre="abajo" /></>} />}
        </nav>

        {/* Siempre en el mismo lugar: crear algo nuevo no depende de en qué pantalla estés */}
        {nuevas.length > 0 && !esCelular && <MenuDesplegable opciones={nuevas} onElegir={(clave) => navegar(clave)}
          claseBoton="boton boton-primario boton-nuevo"
          contenidoBoton={<><Icono nombre="agregar" />Nuevo</>} />}
        {nuevas.length > 0 && esCelular && <MenuDesplegable
          opciones={opcionesNuevo(nuevas, { esCelular: true, puedeAgregar: puedeAgregarLugar(usuario) })}
          etiqueta="Nuevo" contenidoBoton={<Icono nombre="agregar" />}
          claseBoton="boton boton-primario boton-nuevo boton-nuevo-cuadrado"
          onElegir={(clave) => {
            const [destino, params] = destinoDeNuevo(clave, Date.now())
            navegar(destino, params)
          }} />}
        {/* Modo claro u oscuro. En el celular está en el menú del avatar. */}
        {!esCelular && <BotonTema />}
        {/* "?": qué se hace en la pantalla actual (contenido en utils/ayuda.js).
            En el celular se abre desde el menú del avatar, por eso no hay botón. */}
        {esCelular
          ? <BotonAyuda clave={paginaActual} rol={usuario.rol} abierta={ayudaAbierta}
            onCerrar={() => setAyudaAbierta(false)} volverA={refAvatar} />
          : <BotonAyuda clave={paginaActual} rol={usuario.rol} />}
        <BarraUsuario onAyuda={ayudaPara(paginaActual, usuario.rol) ? () => setAyudaAbierta(true) : undefined}
          volverA={refAvatar} />
      </header>

      <main className={completa ? 'pagina-completa' : 'pagina'} id="contenido" tabIndex={-1}>
        <Suspense fallback={<CargandoPantalla />}>
          <Componente key={`${paginaActual}-${vista.params.vez ?? ''}`} params={vista.params} onNavegar={navegar} />
        </Suspense>

        {!completa && (
          <footer className="pie-pagina">
            <span>FARO · Gestión del mantenimiento municipal</span>
            <span>Municipalidad de Estación General Paz · Córdoba, Argentina</span>
          </footer>
        )}
      </main>

      {/* En el celular las secciones bajan, al alcance del pulgar (en la compu esta barra no se muestra) */}
      <nav className="barra-inferior" aria-label="Secciones" style={{ '--cantidad-secciones': secciones.length + (mas.length > 0 ? 1 : 0) }}>
        {secciones.map((seccion) => (
          <a key={seccion.clave} href="#contenido"
            className={seccion.clave === paginaActual ? 'nav-abajo nav-abajo-activo' : 'nav-abajo'}
            aria-current={seccion.clave === paginaActual ? 'page' : undefined}
            onClick={(evento) => irA(evento, seccion.clave)}>
            <span className="nav-abajo-icono"><Icono nombre={seccion.icono} /></span>
            {seccion.titulo}
          </a>
        ))}
        {mas.length > 0 && <MenuDesplegable haciaArriba opciones={mas} claveActual={paginaActual} onElegir={(clave) => navegar(clave)}
          claseBoton={estaEnMas ? 'nav-abajo nav-abajo-activo' : 'nav-abajo'}
          contenidoBoton={<><span className="nav-abajo-icono"><Icono nombre="mas" /></span>Más</>} />}
      </nav>
    </div>
  )
}

// Mientras se baja una pantalla que se carga aparte (hoy, Reportes)
function CargandoPantalla() {
  return (
    <div className="panel estado-listado" role="status">
      <span className="indicador-carga" aria-hidden="true" />
      <p>Abriendo la pantalla…</p>
    </div>
  )
}

function App() {
  const { usuario } = useSesion()
  return (
    <>
      <RutaProtegida>{usuario && <Aplicacion key={usuario.id} />}</RutaProtegida>
      {/* Después de un deploy: "Hay una versión nueva de FARO → Actualizar" (también en la pantalla de ingreso) */}
      <AvisoVersionNueva />
    </>
  )
}

export default App
