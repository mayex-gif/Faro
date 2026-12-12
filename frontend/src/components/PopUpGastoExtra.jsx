import { useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useDialogo } from '../hooks/useDialogo'
import { MAX_CONCEPTO, validarGastoExtra } from '../utils/gastoDiario'
import EncabezadoFormulario from './EncabezadoFormulario'
import Icono from './Icono'
import '../estilos-cierre.css'
import '../estilos-formularios.css'

// El pop-up de "+ Gasto extra": un gasto del día que no es de ninguna OT (ej: la nafta del camión). Solo concepto y monto.
// Las reglas están en utils/gastoDiario.js (validarGastoExtra). Lo validado se le pasa a la página (onGuardar), que lo manda.
// Se dibuja en <body> (createPortal) y se cierra con "Volver" o Escape (no tocando afuera).
// Props: titulo (ej. "Viernes 12/12"), diaCerrado (el encargado mira un día ya cerrado: va como ajuste posterior),
//        enviando, error, onGuardar({ concepto, monto }), onCerrar
function PopUpGastoExtra({ titulo = '', diaCerrado = false, enviando = false, error = '', onGuardar, onCerrar }) {
  const id = useId()
  const ventana = useRef(null)
  const [concepto, setConcepto] = useState('')
  const [monto, setMonto] = useState('')
  const [errores, setErrores] = useState({})

  useDialogo(ventana, { ocupado: enviando, onCerrar })

  function guardar(evento) {
    evento.preventDefault()
    evento.stopPropagation()
    if (enviando) return
    const resultado = validarGastoExtra({ concepto, monto })
    setErrores(resultado.errores)
    if (!resultado.valido) {
      document.getElementById(`${id}-${resultado.errores.concepto ? 'concepto' : 'monto'}`)?.focus()
      return
    }
    onGuardar(resultado.valores)
  }

  function describir(campo, idAyuda) {
    return { 'aria-invalid': Boolean(errores[campo]), 'aria-describedby': errores[campo] ? `${id}-error-${campo}` : idAyuda }
  }

  return createPortal(
    <div className="popup-cierre popup-cierre-chico">
      <form ref={ventana} className="popup-ventana popup-chico" role="dialog" aria-modal="true"
        aria-labelledby={`${id}-titulo`} onSubmit={guardar} aria-busy={enviando} noValidate>
        <EncabezadoFormulario tipo="crear" icono="caja" titulo="Gasto extra"
          ayuda="Un gasto del día que no es de ningún trabajo." etiqueta={titulo} idTitulo={`${id}-titulo`} />

        <div className="popup-cuerpo">
          {diaCerrado && (
            <p className="popup-aviso" role="status">Este día ya está cerrado: el gasto va a quedar como ajuste posterior.</p>
          )}

          <div className="campo">
            <label htmlFor={`${id}-concepto`}>Concepto <span aria-hidden="true">*</span></label>
            <input id={`${id}-concepto`} type="text" maxLength={MAX_CONCEPTO} autoComplete="off" required value={concepto}
              disabled={enviando} placeholder="Nafta del camión de residuos" {...describir('concepto', `${id}-ayuda-concepto`)}
              onChange={(evento) => { setConcepto(evento.target.value); setErrores((e) => ({ ...e, concepto: undefined })) }} />
            {errores.concepto
              ? <p id={`${id}-error-concepto`} className="error-campo">{errores.concepto}</p>
              : <p id={`${id}-ayuda-concepto`} className="ayuda-campo">{concepto.trim().length} / {MAX_CONCEPTO}</p>}
          </div>

          <div className="campo">
            <label htmlFor={`${id}-monto`}>Monto <span aria-hidden="true">*</span></label>
            <div className="entrada-con-prefijo">
              <span aria-hidden="true">$</span>
              <input id={`${id}-monto`} type="text" inputMode="decimal" autoComplete="off" required placeholder="0" value={monto}
                disabled={enviando} {...describir('monto', `${id}-ayuda-monto`)}
                onChange={(evento) => { setMonto(evento.target.value); setErrores((e) => ({ ...e, monto: undefined })) }} />
            </div>
            {errores.monto
              ? <p id={`${id}-error-monto`} className="error-campo">{errores.monto}</p>
              : <p id={`${id}-ayuda-monto`} className="ayuda-campo">Escribí solo el número (ej: 8000 o 8000,50).</p>}
          </div>

          <div aria-live="assertive" aria-atomic="true">
            {error && <p className="mensaje mensaje-error" role="alert">{error}</p>}
          </div>
        </div>

        <footer className="popup-pie">
          <button type="button" className="boton boton-secundario" onClick={onCerrar} disabled={enviando}>
            <Icono nombre="volver" />Volver
          </button>
          <button type="submit" className="boton-formulario boton-formulario--crear" disabled={enviando}>
            {enviando ? <span className="indicador-carga" aria-hidden="true" /> : <Icono nombre="guardar" />}
            {enviando ? 'Guardando…' : 'Guardar gasto'}
          </button>
        </footer>
      </form>
    </div>,
    document.body,
  )
}

export default PopUpGastoExtra
