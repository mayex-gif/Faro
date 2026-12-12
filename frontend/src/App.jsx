import { Suspense, lazy, useEffect, useState } from 'react'
import Icono from './components/Icono'
import Buscador from './components/Buscador'
import MenuDesplegable from './components/MenuDesplegable'
import BarraUsuario from './components/BarraUsuario'
import BotonAyuda from './components/BotonAyuda'
import RutaProtegida from './components/RutaProtegida'
import AvisoVersionNueva from './components/AvisoVersionNueva'
import { useSesion } from './context/useSesion'
import { inicioDe, puedeVer, tieneRol } from './utils/permisos'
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
import { MAS, NUEVO, SECCIONES, esPantallaCompleta, tituloDe } from './utils/navegacion'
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
  // Qué pantalla se está mostrando y con qué datos (params: ej. { lugarId: 3 } para abrir la ficha de un lugar)
  const [vista, setVista] = useState({ clave: inicioDe(usuario), params: {} })
  const paginaActual = puedeVer(usuario, vista.clave) ? vista.clave : inicioDe(usuario)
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

  function irA(evento, clave) {
    evento.preventDefault() // evita el salto del enlace: cambiamos de pantalla nosotros
    navegar(clave)
  }

  return (
    <div className={completa ? 'aplicacion aplicacion-completa' : 'aplicacion'}>
      <a className="saltar-contenido" href="#contenido">Saltar al contenido</a>

      <header className="barra-superior">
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
            "vez" cambia en cada búsqueda: así el mapa se vuelve a armar aunque ya se esté viendo. */}
        <Buscador onElegirLugar={(lugarId) => navegar('mapa', { lugarId, vez: Date.now() })} />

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
        {nuevas.length > 0 && <MenuDesplegable opciones={nuevas} onElegir={(clave) => navegar(clave)}
          claseBoton="boton boton-primario boton-nuevo"
          contenidoBoton={<><Icono nombre="agregar" />Nuevo</>} />}
        {/* "?": qué se hace en la pantalla actual (contenido en utils/ayuda.js) */}
        <BotonAyuda clave={paginaActual} rol={usuario.rol} />
        <BarraUsuario />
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
