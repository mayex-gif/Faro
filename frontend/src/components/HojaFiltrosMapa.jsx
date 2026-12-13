import { useId, useRef } from 'react'
import { useDialogo } from '../hooks/useDialogo'
import { FILTROS_LUGARES_VACIOS } from '../utils/listaLugares'
import BotoncitosLugares from './BotoncitosLugares'

// La hoja que sube desde abajo al tocar "Filtros" en el mapa (celular y tablet): los botoncitos para filtrar lugares.
// Se cierra con "Listo", con Escape o tocando afuera. useDialogo mueve el foco y lo devuelve al botón "Filtros".
// Props: filtros ({ conTrabajos, tipos }), cantidad (cuántos filtros hay prendidos), onCambiar(filtrosNuevos), onCerrar
function HojaFiltrosMapa({ filtros, cantidad, onCambiar, onCerrar }) {
  const id = useId()
  const ventana = useRef(null)

  useDialogo(ventana, { onCerrar })

  return (
    <div className="hoja-filtros-fondo" onClick={(evento) => { if (evento.target === evento.currentTarget) onCerrar() }}>
      <div ref={ventana} className="hoja-filtros" role="dialog" aria-modal="true" aria-labelledby={`${id}-titulo`}>
        <h2 id={`${id}-titulo`} tabIndex={-1}>Filtrar lugares</h2>
        <BotoncitosLugares filtros={filtros} onCambiar={onCambiar} className="botoncitos-en-hoja" />
        <div className="hoja-filtros-botones">
          <button type="button" className="boton boton-secundario" disabled={cantidad === 0}
            onClick={() => onCambiar(FILTROS_LUGARES_VACIOS)}>
            Limpiar
          </button>
          <button type="button" className="boton boton-primario" onClick={onCerrar}>Listo</button>
        </div>
      </div>
    </div>
  )
}

export default HojaFiltrosMapa
