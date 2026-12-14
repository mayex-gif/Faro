import { useId, useState } from 'react'
import Icono from './Icono'
import PanelComentarios from './PanelComentarios'
import PastillaTipoTrabajo from './PastillaTipoTrabajo'
import { PRIORIDADES, etiqueta } from '../utils/ordenesTrabajo'
import { aspectoDelTipo } from '../utils/historia'
import { COLORES_PRIORIDAD } from '../utils/mapa'
import { accionesDeTarea, textoAccion } from '../utils/tareas'
import useEsCelular from '../hooks/useEsCelular'

// Una tarea del capataz, pensada para el celular: datos claros y un botón grande con la acción principal.
// Props:
// - orden: la OT
// - estados: los estados del flujo (de ellos sale qué acciones se ofrecen)
// - ocupada: true mientras se guarda un cambio de esta tarea
// - bloqueada: true si hay otra tarea guardándose (se deshabilitan los botones de las demás)
// - onAccion(orden, estadoNuevo): se tocó "Iniciar", "Finalizar" u otra opción
// - onVerFicha(lugarId): abre la ficha histórica del lugar
// - onVerEnMapa(lugarId): lleva al mapa, al lugar de la tarea (opcional; solo se ofrece en el celular)
// - orden.sinEnviar: true si el estado que se ve se cambió sin señal y todavía no llegó al servidor
// Abajo de todo, "Comentarios y fotos" (el muro de la OT): se carga recién cuando se abre.
function TarjetaTarea({ orden, estados = [], ocupada, bloqueada, onAccion, onVerFicha, onVerEnMapa, soloLectura = false }) {
  const { principal, otras } = soloLectura ? { principal: null, otras: [] } : accionesDeTarea(orden, estados)
  const sinPermiso = ocupada || bloqueada
  const [verComentarios, setVerComentarios] = useState(false)
  const esCelular = useEsCelular()
  // Celular: "Otras opciones" y "Comentarios y fotos" quedan detrás del botón "⋯"
  const [verMas, setVerMas] = useState(false)
  const idMas = useId()

  const bloqueOtras = otras.length > 0 && (
    <details className="tarea-otras">
      <summary>Otras opciones</summary>
      <div className="tarea-otras-botones">
        {otras.map((estado) => (
          <button key={estado.id} type="button" className="boton boton-secundario boton-tarea-secundario"
            disabled={sinPermiso} onClick={() => onAccion(orden, estado)}
            aria-label={`${textoAccion(estado, false)}: orden ${orden.id}`}>
            {textoAccion(estado, false)}
          </button>
        ))}
      </div>
    </details>
  )
  // En el celular va en la fila de acciones (con el texto corto); en la compu, suelto como siempre
  const botonFicha = onVerFicha && <button type="button" className="boton boton-secundario boton-tarea-secundario"
    onClick={() => onVerFicha(orden.lugarId)}
    aria-label={`Ver la ficha histórica de ${orden.lugarNombre}`}>
    <Icono nombre="historial" />{esCelular ? 'Ficha' : 'Ficha del lugar'}
  </button>
  const bloqueComentarios = orden.id != null && (
    <details className="tarea-comentarios" onToggle={(evento) => setVerComentarios(evento.currentTarget.open)}>
      <summary><Icono nombre="comentario" />Comentarios y fotos</summary>
      {verComentarios && <PanelComentarios orden={orden} mostrarTitulo={false} />}
    </details>
  )

  return (
    // El borde de color repite la prioridad (RNF11); el texto de la prioridad está siempre escrito.
    // El fondo lleva el color del tipo de trabajo (clase .tipo-*); la franja de la izquierda sigue siendo la prioridad.
    <li className={`tarjeta-tarea ${aspectoDelTipo(orden.tipo).clase}`} style={{ borderLeftColor: COLORES_PRIORIDAD[orden.prioridad] }}>
      <div>
        <h3 className="tarea-titulo" id={`tarea-${orden.id}`} tabIndex={-1}>{orden.descripcion}</h3>
        <p className="tarea-lugar"><Icono nombre="lugar" />{orden.lugarNombre}</p>
        <span className="numero-orden">OT #{orden.id}</span>
      </div>

      <div className="tarea-chips">
        <span className={`estado prioridad-${orden.prioridad.toLowerCase()}`}>
          <span className="estado-punto" aria-hidden="true" />
          Prioridad {etiqueta(PRIORIDADES, orden.prioridad).toLowerCase()}
        </span>
        {orden.estadoNombre && (
          <span className="estado estado-orden" style={{ '--color-estado': orden.estadoColor }}>
            <span className="estado-punto" aria-hidden="true" />
            {orden.estadoNombre}
          </span>
        )}
        <PastillaTipoTrabajo tipo={orden.tipo} />
        {/* Cambiada sin señal: todavía no llegó al servidor (ver AvisoCambiosPendientes) */}
        {orden.sinEnviar && <span className="estado estado-sin-enviar">Sin enviar</span>}
      </div>

      {!soloLectura && (principal ? (
        <button type="button" className={`boton boton-primario boton-tarea${principal.cierre ? ' boton-tarea-finalizar' : ''}`} disabled={sinPermiso}
          onClick={() => onAccion(orden, principal)}
          aria-label={`${textoAccion(principal, true)}: orden ${orden.id}`}>
          <Icono nombre={principal.cierre ? 'guardar' : 'iniciar'} />
          {ocupada ? 'Guardando…' : textoAccion(principal, true)}
        </button>
      ) : (
        <p className="orden-cerrada">No hay acciones disponibles para esta tarea.</p>
      ))}

      {esCelular ? <>
        <div className="tarea-acciones-secundarias">
          {onVerEnMapa && <button type="button" className="boton boton-secundario boton-tarea-secundario"
            onClick={() => onVerEnMapa(orden.lugarId)}
            aria-label={`Ver en el mapa: ${orden.lugarNombre}`}>
            <Icono nombre="mapa" />Ver en el mapa
          </button>}
          {botonFicha}
          <button type="button" className="boton boton-secundario boton-tarea-mas" aria-expanded={verMas}
            aria-controls={idMas} aria-label="Más acciones y comentarios" onClick={() => setVerMas((anterior) => !anterior)}>
            <Icono nombre="puntos" />
          </button>
        </div>
        <div id={idMas} className="tarea-mas" hidden={!verMas}>
          {bloqueOtras}
          {bloqueComentarios}
        </div>
      </> : <>
        {bloqueOtras}
        {botonFicha}
        {bloqueComentarios}
      </>}
    </li>
  )
}

export default TarjetaTarea
