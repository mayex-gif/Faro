import Icono from './Icono'
import PastillaTipoTrabajo from './PastillaTipoTrabajo'
import { ORIGENES, PRIORIDADES, etiqueta, formatearFecha } from '../utils/ordenesTrabajo'
import { aspectoDelTipo } from '../utils/historia'
import { fechaProgramada } from '../utils/recurrencia'
import { textoGastoDeLaOrden } from '../utils/cierreOrden'

// Props:
// - ordenes: la lista a mostrar
// - idEditando: id de la OT en edición (para resaltar su fila)
// - onEditar: función a llamar al tocar "Editar" (si no se pasa, no se muestra la columna)
// - errorCarga: true si falló la carga (para no decir "no hay órdenes" cuando en realidad hubo un error)
// - estados: los estados posibles, cada uno con "siguientes" (ids de los estados a los que se puede pasar)
// - onCambiarEstado: función a llamar al tocar "Pasar a ..." → onCambiarEstado(orden, estadoNuevo)
// - idCambiandoEstado: id de la OT que está cambiando de estado (sus botones se deshabilitan)
// - onVerComentarios: función a llamar al tocar "Comentarios" → onVerComentarios(orden) (si no se pasa, no se muestra)
// Una OT cargada sin señal (sinEnviar) todavía no tiene número: se marca "Nueva · Sin enviar" y no tiene acciones.
function TablaOrdenes({ ordenes, idEditando, onEditar, errorCarga, estados = [], onCambiarEstado, idCambiandoEstado, sinCoincidencias, onLimpiarFiltros, onVerComentarios }) {
  const conAcciones = Boolean(onEditar || onVerComentarios)
  // "Diccionario" id → estado, para encontrar rápido el estado de cada OT
  const estadosPorId = new Map(estados.map((estado) => [estado.id, estado]))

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

  return (
    <>
      <p className="ayuda-tabla" id="ayuda-tabla-ordenes">Deslizá la tabla hacia los lados para ver todas las columnas.</p>
      <div className="tabla-contenedor" role="region" aria-labelledby="titulo-listado-ordenes"
        aria-describedby="ayuda-tabla-ordenes" tabIndex={0}>
        <table className="tabla tabla-ordenes">
          <caption className="solo-lectores">Órdenes de trabajo registradas</caption>
          <thead>
            <tr>
              <th scope="col">Trabajo</th>
              <th scope="col">Lugar</th>
              <th scope="col">Ubicación</th>
              <th scope="col">Tipo</th>
              <th scope="col">Origen</th>
              <th scope="col">Prioridad</th>
              <th scope="col">Estado</th>
              <th scope="col">Creada</th>
              {conAcciones && <th scope="col">Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {ordenes.map((orden) => {
              const estadoActual = estadosPorId.get(orden.estadoId)
              const cerrada = Boolean(estadoActual?.cierre)
              // Los estados a los que se puede pasar desde el actual (vacío si está cerrada)
              const siguientes = (estadoActual?.siguientes ?? [])
                .map((id) => estadosPorId.get(id))
                .filter(Boolean)
              const cambiando = orden.id === idCambiandoEstado
              return (
              // La fila entera lleva el color del tipo de trabajo (ver .tabla-ordenes en App.css)
              <tr key={orden.id ?? orden.claveLocal}
                className={[aspectoDelTipo(orden.tipo).clase, orden.id === idEditando ? 'fila-editando' : ''].filter(Boolean).join(' ')}>
                <th scope="row">
                  <span className="nombre-lugar">{orden.descripcion}</span>
                  {orden.id != null ? <span className="numero-orden">OT #{orden.id}</span>
                    : <span className="estado estado-sin-enviar">Nueva · Sin enviar</span>}
                  {orden.id === idEditando && <span className="marca-edicion">En edición</span>}
                  {orden.reglaMantenimientoId != null && <span className="marca-periodica">
                    <Icono nombre="mantenimiento" />Periódica
                    {orden.fechaPlanificada && <span className="fecha-prevista">Prevista: <time dateTime={orden.fechaPlanificada}>{fechaProgramada(orden.fechaPlanificada)}</time></span>}
                  </span>}
                </th>
                <td>{orden.lugarNombre}</td>
                <td>{orden.altura ? `Altura ${orden.altura}` : (orden.calleEntre1 ? `Entre ${orden.calleEntre1} y ${orden.calleEntre2}` : '—')}</td>
                <td><PastillaTipoTrabajo tipo={orden.tipo} /></td>
                <td>{etiqueta(ORIGENES, orden.origen)}</td>
                <td>
                  <span className={`estado prioridad-${orden.prioridad.toLowerCase()}`}>
                    <span className="estado-punto" aria-hidden="true" />
                    {etiqueta(PRIORIDADES, orden.prioridad)}
                  </span>
                </td>
                <td>
                  {orden.estadoNombre ? (
                    // El color del texto viene del backend (configurable); el fondo es blanco (ver .tabla-ordenes .estado)
                    <span className="estado estado-orden" style={{ '--color-estado': orden.estadoColor }}>
                      <span className="estado-punto" aria-hidden="true" />
                      {orden.estadoNombre}
                    </span>
                  ) : '—'}
                  {/* Cuánto se gastó en total (pop-up de "Finalizar") y la diferencia con lo declarado al crearla */}
                  {orden.gastoReal != null && (
                    <span className="gasto-orden">{textoGastoDeLaOrden(orden)}</span>
                  )}
                </td>
                <td className="fecha-tabla">{formatearFecha(orden.fechaCreacion)}</td>
                {conAcciones && orden.sinEnviar && orden.id == null && (
                  <td><span className="orden-cerrada">Se registra cuando vuelva la señal</span></td>
                )}
                {conAcciones && !(orden.sinEnviar && orden.id == null) && (
                  <td>
                    <div className="acciones acciones-orden">
                      {onVerComentarios && (
                        <button type="button" className="boton boton-tabla" onClick={() => onVerComentarios(orden)}
                          aria-label={`Ver los comentarios y fotos de la orden ${orden.id}`}>
                          <Icono nombre="comentario" />Comentarios
                        </button>
                      )}
                      {onEditar && !cerrada && (
                        <button type="button" className="boton boton-tabla" onClick={() => onEditar(orden)}
                          aria-label={`Editar la orden ${orden.id}`} disabled={cambiando}>
                          <Icono nombre="editar" />Editar
                        </button>
                      )}
                      {onCambiarEstado && siguientes.map((estado) => (
                        <button key={estado.id} type="button" className="boton boton-tabla boton-estado"
                          onClick={() => onCambiarEstado(orden, estado)} disabled={cambiando}
                          aria-label={`Pasar la orden ${orden.id} a ${estado.nombre}`}>
                          Pasar a {estado.nombre}
                        </button>
                      ))}
                      {onEditar && cerrada && <span className="orden-cerrada">Cerrada, sin cambios</span>}
                    </div>
                  </td>
                )}
              </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}

export default TablaOrdenes
