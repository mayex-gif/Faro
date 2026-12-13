import Icono from './Icono'
import MenuDesplegable from './MenuDesplegable'
import PastillaTipoTrabajo from './PastillaTipoTrabajo'
import { PRIORIDADES, etiqueta, formatearFecha } from '../utils/ordenesTrabajo'
import { accionesDeOrden } from '../utils/accionesOrden'
import { aspectoDelTipo } from '../utils/historia'
import { fechaProgramada } from '../utils/recurrencia'
import { textoGastoDeLaOrden } from '../utils/cierreOrden'

// Las órdenes de Trabajos en el celular: una tarjeta por orden en vez de la tabla (la elige PaginaOrdenes).
// Recibe las mismas props que TablaOrdenes (ver ese archivo), y además:
// - onVerFicha(lugarId): abre la ficha histórica del lugar (opcional)
// - onVerEnMapa(lugarId): lleva al mapa, al lugar de la orden (opcional)
// - onAsignar(): lleva a Cuadrillas, para las órdenes que esperan cuadrilla (opcional)
// Un botón grande con la acción principal y, detrás de "⋯", el resto (las acciones de estado salen de accionesDeOrden).
// Una OT cargada sin señal (sinEnviar) todavía no tiene número: se marca "Nueva · Sin enviar" y no tiene acciones.
function TarjetaOrden({
  ordenes, idEditando, onEditar, errorCarga, estados = [], onCambiarEstado, idCambiandoEstado, sinCoincidencias,
  onLimpiarFiltros, onVerComentarios, onVerFicha, onVerEnMapa, onAsignar,
}) {
  if (ordenes.length === 0) {
    if (errorCarga) return null
    return (
      <div className="estado-listado estado-vacio">
        <span className="icono-vacio"><Icono nombre="orden" /></span>
        <h3>{sinCoincidencias ? 'Ninguna orden coincide con los filtros' : 'Todavía no hay órdenes de trabajo'}</h3>
        <p>{sinCoincidencias
          ? 'Probá con otros criterios o limpiá los filtros para ver todas las órdenes.'
          : 'Cuando registres una orden, vas a poder consultarla y modificarla acá.'}</p>
        {sinCoincidencias && (
          <button type="button" className="boton boton-secundario" onClick={onLimpiarFiltros}>
            Ver todas las órdenes
          </button>
        )}
      </div>
    )
  }

  const estadosPorId = new Map(estados.map((estado) => [estado.id, estado]))

  return (
    <ul className="lista-ordenes-tarjetas" aria-labelledby="titulo-listado-ordenes">
      {ordenes.map((orden) => {
        const cerrada = Boolean(estadosPorId.get(orden.estadoId)?.cierre)
        const cambiando = orden.id === idCambiandoEstado
        const sinNumero = orden.sinEnviar && orden.id == null
        const { principal, menu } = accionesDeOrden(orden, estados)
        // Las acciones de estado solo se ofrecen si la página lo permite (igual que en la tabla)
        const accionesEstado = onCambiarEstado ? menu : []

        // Las opciones del "⋯", en este orden
        const opciones = []
        if (!sinNumero) {
          if (onEditar && !cerrada) opciones.push({ clave: 'editar', titulo: 'Editar', icono: 'editar' })
          if (onVerComentarios) opciones.push({ clave: 'comentarios', titulo: 'Comentarios y fotos', icono: 'comentario' })
          if (onVerFicha) opciones.push({ clave: 'ficha', titulo: 'Ficha del lugar', icono: 'historial' })
          if (onVerEnMapa) opciones.push({ clave: 'mapa', titulo: 'Ver en el mapa', icono: 'mapa' })
          accionesEstado.forEach((accion) => opciones.push({
            clave: `estado-${accion.estado.id}`, titulo: `Pasar a ${accion.estado.nombre}`, peligro: accion.peligro,
          }))
        }

        function elegir(clave) {
          if (cambiando) return // mientras cambia de estado no se hace nada más con esta OT (como los botones de la tabla)
          if (clave === 'editar') onEditar(orden)
          else if (clave === 'comentarios') onVerComentarios(orden)
          else if (clave === 'ficha') onVerFicha(orden.lugarId)
          else if (clave === 'mapa') onVerEnMapa(orden.lugarId)
          else onCambiarEstado(orden, accionesEstado.find((accion) => `estado-${accion.estado.id}` === clave).estado)
        }

        return (
          // La tarjeta lleva el color del tipo de trabajo (la clase .tipo-* trae las variables --tipo-*)
          <li key={orden.id ?? orden.claveLocal}
            className={['tarjeta-orden', aspectoDelTipo(orden.tipo).clase, orden.id === idEditando ? 'tarjeta-orden-editando' : ''].filter(Boolean).join(' ')}>
            <div>
              <h3 className="tarjeta-orden-titulo">{orden.descripcion}</h3>
              <p className="tarjeta-orden-lugar"><Icono nombre="lugar" />{orden.lugarNombre}</p>
              {orden.id != null ? <span className="numero-orden">OT #{orden.id}</span>
                : <span className="estado estado-sin-enviar">Nueva · Sin enviar</span>}
              {orden.id === idEditando && <span className="marca-edicion">En edición</span>}
              {orden.reglaMantenimientoId != null && <span className="marca-periodica">
                <Icono nombre="mantenimiento" />Periódica
                {orden.fechaPlanificada && <span className="fecha-prevista">Prevista: <time dateTime={orden.fechaPlanificada}>{fechaProgramada(orden.fechaPlanificada)}</time></span>}
              </span>}
            </div>

            <div className="tarjeta-orden-chips">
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
            </div>

            <p className="tarjeta-orden-datos">
              {orden.cuadrillaNombre ? `Cuadrilla: ${orden.cuadrillaNombre}` : 'Sin cuadrilla asignada'}
              {' · '}Creada {formatearFecha(orden.fechaCreacion)}
            </p>
            {orden.gastoReal != null && textoGastoDeLaOrden(orden) && (
              <p className="gasto-orden">{textoGastoDeLaOrden(orden)}</p>
            )}

            {sinNumero && <p className="orden-cerrada">Se registra cuando vuelva la señal</p>}
            {!sinNumero && onEditar && cerrada && <p className="orden-cerrada">Cerrada, sin cambios</p>}

            {(principal || opciones.length > 0) && (
              <div className="tarjeta-orden-acciones">
                {principal?.tipo === 'asignar' && onAsignar && (
                  <button type="button" className="boton boton-primario boton-tarjeta-orden" onClick={onAsignar}
                    aria-label={`Asignar cuadrilla a la orden ${orden.id}`}>
                    <Icono nombre="cuadrilla" />Asignar cuadrilla
                  </button>
                )}
                {principal?.tipo === 'estado' && onCambiarEstado && (
                  <button type="button" className="boton boton-primario boton-tarjeta-orden" disabled={cambiando}
                    onClick={() => onCambiarEstado(orden, principal.estado)}
                    aria-label={`Pasar la orden ${orden.id} a ${principal.estado.nombre}`}>
                    Pasar a {principal.estado.nombre}
                  </button>
                )}
                {opciones.length > 0 && (
                  <MenuDesplegable claseBoton="boton boton-secundario boton-tarjeta-mas" etiqueta={`Más acciones de la OT ${orden.id}`}
                    contenidoBoton={<Icono nombre="puntos" />} opciones={opciones} onElegir={elegir} />
                )}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export default TarjetaOrden
