import Icono from './Icono'
import PastillaTipoTrabajo from './PastillaTipoTrabajo'
import { agruparPorDia, aspectoDelTipo, cierreDelEvento, datosDelCierre, detalleEvento, horaEvento, marcaDelEvento, nombreDia, ordenDelEvento, tituloEvento } from '../utils/historia'

// Dibuja la historia de un lugar: los eventos agrupados por día, del más nuevo al más viejo.
// Cada evento lleva el color de su tipo de trabajo (fondo + franja), una pastilla con el nombre del tipo y una marca
// con ícono que dice qué pasó; el texto siempre lo dice también (la guía de estilos pide no depender solo del color).
function LineaDeTiempo({ eventos }) {
  if (eventos.length === 0) {
    return (
      <div className="estado-listado estado-vacio">
        <span className="icono-vacio"><Icono nombre="historia" /></span>
        <h3>Este lugar todavía no tiene historia</h3>
        <p>Cuando se registre una orden de trabajo para este lugar,<br />vas a ver acá cada paso que siga.</p>
      </div>
    )
  }

  return (
    <div className="linea-tiempo">
      {agruparPorDia(eventos).map((grupo) => (
        <section key={grupo.dia} className="dia-linea" aria-labelledby={`dia-${grupo.dia}`}>
          <h3 id={`dia-${grupo.dia}`}>
            <time dateTime={grupo.dia}>{nombreDia(grupo.dia)}</time>
          </h3>
          <ol className="eventos-linea">
            {grupo.eventos.map((evento, posicion) => {
              const detalle = detalleEvento(evento)
              const cierre = cierreDelEvento(evento) // lo del pop-up de "Finalizar"
              const datos = datosDelCierre(evento) // los mismos datos, en celdas grandes (solo al finalizar)
              const aspecto = aspectoDelTipo(evento.tipoTrabajo)
              const marca = marcaDelEvento(evento)
              return (
                <li key={`${evento.fecha}-${evento.tipo}-${evento.ordenId}-${posicion}`}
                  className={`evento ${aspecto.clase}${evento.cierre ? ' evento-cierre' : ''}`}>
                  {/* La marca es solo visual (aria-hidden): lo que pasó le llega al lector como texto oculto en el encabezado */}
                  <span className={`evento-marca ${marca.clase}`} aria-hidden="true"
                    style={marca.color ? { '--color-evento': marca.color } : undefined}>
                    <Icono nombre={marca.icono} />
                  </span>
                  <p className="evento-encabezado">
                    <span className="solo-lectores">{marca.texto},</span>
                    <time dateTime={evento.fecha}>{horaEvento(evento.fecha)}</time>
                    <strong>{tituloEvento(evento)}</strong>
                    <PastillaTipoTrabajo tipo={evento.tipoTrabajo} />
                    {evento.cierre && <span className="marca-cierre">Orden cerrada</span>}
                  </p>
                  {detalle && <p className="evento-detalle">{detalle}</p>}
                  {/* En la finalización los datos van en celdas grandes y ya dicen todo lo del texto largo: no se repite */}
                  {datos.length > 0 ? (
                    <dl className="datos-cierre">
                      {datos.map((dato) => (
                        <div key={dato.titulo} className="dato-cierre">
                          <dt>{dato.titulo}</dt>
                          <dd className="dato-cierre-valor">{dato.valor}</dd>
                          {dato.nota && <dd className="dato-cierre-nota">{dato.nota}</dd>}
                        </div>
                      ))}
                    </dl>
                  ) : (
                    cierre && <p className="evento-detalle evento-datos-cierre">{cierre}</p>
                  )}
                  <p className="evento-orden">{ordenDelEvento(evento)}</p>
                </li>
              )
            })}
          </ol>
        </section>
      ))}
    </div>
  )
}

export default LineaDeTiempo