import { useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useDialogo } from '../hooks/useDialogo'
import EncabezadoFormulario from './EncabezadoFormulario'
import Icono from './Icono'
import '../estilos-cierre.css'
import '../estilos-formularios.css'

// El pop-up chico que pide confirmación en el Gasto del día: "Cerrar el día" y "Borrar un gasto extra".
// Solo muestra cosas y avisa: lo que se hace al confirmar lo decide la página (onConfirmar).
// Se dibuja directo en <body> (createPortal) y se cierra con "Volver" o Escape (no tocando afuera).
// En el celular es una hoja que sube desde abajo (mismos estilos que "Cancelar una OT").
// Props: tipo ('ajustes' para cerrar el día, 'cancelar' para borrar: el color del encabezado y del botón),
//        icono, etiqueta, titulo, texto, textoBoton, textoOcupado, enviando, error, onConfirmar(), onCerrar()
function PopUpConfirmarGasto({ tipo = 'ajustes', icono, etiqueta, titulo, texto, textoBoton, textoOcupado, enviando = false, error = '', onConfirmar, onCerrar }) {
  const id = useId()
  const ventana = useRef(null)

  useDialogo(ventana, { ocupado: enviando, onCerrar })

  function confirmar(evento) {
    evento.preventDefault()
    evento.stopPropagation() // que no llegue a un formulario de atrás (React pasa los eventos aunque esté en <body>)
    if (!enviando) onConfirmar()
  }

  return createPortal(
    <div className="popup-cierre popup-cierre-chico">
      <form ref={ventana} className="popup-ventana popup-chico" role="dialog" aria-modal="true"
        aria-labelledby={`${id}-titulo`} aria-describedby={`${id}-ayuda`} onSubmit={confirmar} aria-busy={enviando} noValidate>
        <EncabezadoFormulario tipo={tipo} icono={icono} titulo={titulo} etiqueta={etiqueta} idTitulo={`${id}-titulo`} />

        <div className="popup-cuerpo">
          <p id={`${id}-ayuda`} className="popup-ayuda">{texto}</p>
          <div aria-live="assertive" aria-atomic="true">
            {error && <p className="mensaje mensaje-error" role="alert">{error}</p>}
          </div>
        </div>

        <footer className="popup-pie">
          <button type="button" className="boton boton-secundario" onClick={onCerrar} disabled={enviando}>
            <Icono nombre="volver" />Volver
          </button>
          <button type="submit" className={`boton-formulario boton-formulario--${tipo}`} disabled={enviando}>
            {enviando ? <span className="indicador-carga" aria-hidden="true" /> : <Icono nombre={icono} />}
            {enviando ? textoOcupado : textoBoton}
          </button>
        </footer>
      </form>
    </div>,
    document.body,
  )
}

export default PopUpConfirmarGasto
