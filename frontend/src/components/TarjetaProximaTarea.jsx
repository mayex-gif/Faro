import Icono from './Icono'
import PastillaTipoTrabajo from './PastillaTipoTrabajo'
import { COLORES_PRIORIDAD } from '../utils/mapa'
import { PRIORIDADES, etiqueta } from '../utils/ordenesTrabajo'
import { accionesDeTarea, tareaEnPosicion, textoAccion } from '../utils/tareas'

// "Tu próxima tarea": la tarjeta de abajo del mapa del capataz (celular). No cambia estados: los botones
// llevan a "Mis tareas", donde se hace la acción de siempre.
// Props:
// - tareas: las tareas de la cuadrilla, ya ordenadas (utils/tareas.js → tareasDeCuadrilla)
// - indice: cuál se muestra (da la vuelta: después de la última, la primera)
// - onCambiarIndice(nuevo): se tocó ‹ o ›
// - estados: los estados del flujo (de ellos sale la acción principal)
// - onVerTarea(orden): "Ver tarea"
// - onAccion(orden, estado): "Iniciar tarea" o "Finalizar tarea"
// - sinCuadrilla: true si la cuenta no tiene cuadrilla asignada
// - onVerTodo: "Ver todo el pueblo" (cuando no hay tareas que mostrar)
function TarjetaProximaTarea({ tareas, indice, onCambiarIndice, estados, onVerTarea, onAccion, sinCuadrilla = false, onVerTodo }) {
  const { tarea, numero, total } = tareaEnPosicion(tareas, indice)

  if (sinCuadrilla || !tarea) {
    return (
      <section className="tarjeta-proxima-tarea" role="region" aria-label="Tu próxima tarea">
        <p className="proxima-vacia">{sinCuadrilla ? 'Todavía no tenés una cuadrilla asignada.' : 'No tenés tareas abiertas.'}</p>
        <button type="button" className="boton boton-secundario boton-proxima" onClick={onVerTodo}>
          <Icono nombre="mapa" />Ver todo el pueblo
        </button>
      </section>
    )
  }

  const { principal } = accionesDeTarea(tarea, estados)
  const prioridad = etiqueta(PRIORIDADES, tarea.prioridad)

  return (
    <section className="tarjeta-proxima-tarea" role="region" aria-label="Tu próxima tarea">
      <div className="proxima-cabecera">
        <p className="proxima-contador" aria-live="polite" aria-atomic="true">Tu próxima tarea · {numero} de {total}</p>
        {total > 1 && (
          <div className="proxima-flechas">
            <button type="button" className="boton-flecha" aria-label="Tarea anterior" onClick={() => onCambiarIndice(numero - 2)}>
              <Icono nombre="anterior" />
            </button>
            <button type="button" className="boton-flecha" aria-label="Tarea siguiente" onClick={() => onCambiarIndice(numero)}>
              <Icono nombre="siguiente" />
            </button>
          </div>
        )}
      </div>

      <div className="proxima-datos">
        <span className="numero-tarea" aria-hidden="true" style={{ borderColor: COLORES_PRIORIDAD[tarea.prioridad] }}>{numero}</span>
        <div className="proxima-texto">
          <h2>{tarea.lugarNombre || tarea.descripcion}</h2>
          <p>{tarea.descripcion}</p>
          <div className="proxima-chips">
            <PastillaTipoTrabajo tipo={tarea.tipo} />
            <span className="proxima-prioridad">Prioridad {prioridad.toLowerCase()}</span>
          </div>
        </div>
      </div>

      <div className="proxima-botones">
        <button type="button" className="boton boton-secundario boton-proxima" onClick={() => onVerTarea(tarea)}>
          Ver tarea
        </button>
        {principal && (
          <button type="button" className={principal.cierre ? 'boton boton-proxima boton-proxima-finalizar' : 'boton boton-primario boton-proxima'}
            onClick={() => onAccion(tarea, principal)}>
            <Icono nombre={principal.cierre ? 'guardar' : 'iniciar'} />{textoAccion(principal, true)}
          </button>
        )}
      </div>
    </section>
  )
}

export default TarjetaProximaTarea
