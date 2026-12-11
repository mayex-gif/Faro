import { useEffect, useId, useRef, useState } from 'react'
import { useDialogo } from '../hooks/useDialogo'
import useEsCelular from '../hooks/useEsCelular'
import { useFotosElegidas } from '../hooks/useFotosElegidas'
import { nuevoNumero } from '../offline/datosCola'
import {
  armarFinalizacion, casillaDelLugar, gastoInicial, hayErrores, pasosDeFinalizar, textoDiferencia, textoMontoDeclarado,
  textoResumenCierre, validarGasto, validarHoraTerminado, valorHoraLocal,
} from '../utils/cierreOrden'
import { MAX_TEXTO, contadorTexto, fotosQueQuedan } from '../utils/comentarios'
import Icono from './Icono'
import ElegirOpcion from './ElegirOpcion'
import EncabezadoFormulario from './EncabezadoFormulario'
import '../estilos-formularios.css'
import '../estilos-cierre.css'

// Las dos respuestas a "¿El lugar quedó funcionando?". Son textos ('si' / 'no'); el estado del pop-up sigue siendo un booleano.
const OPCIONES_LUGAR = [
  { valor: 'si', etiqueta: 'Sí, quedó bien' },
  { valor: 'no', etiqueta: 'No, sigue con problemas' },
]

// El pop-up que sale al tocar "Finalizar" en Trabajos o en Mis tareas (encargado y capataz). Todo es opcional:
// - "¿El lugar quedó funcionando?", con dos botones grandes (solo si el lugar está Fuera de servicio),
// - "¿Cuándo terminó el trabajo?": viene con la hora de ahora y solo viaja si la persona lo toca,
// - "¿Cuánto se gastó en total?": viene cargado con el monto que se declaró al crear la OT y se corrige
//   hacia arriba o hacia abajo; debajo, la diferencia con lo declarado mientras se escribe,
// - un comentario y fotos de evidencia (se guardan como un comentario de la OT).
// Las reglas están en utils/cierreOrden.js. Lo que se arma se le pasa a la página (onConfirmar), que lo manda.
// En la compu es una ventana en el medio, con dos columnas (estado y gasto a la izquierda; comentario y fotos a la derecha).
// En el celular ocupa toda la pantalla y va paso a paso (uno por pantalla: estado del lugar si corresponde, gasto y evidencia).
// La hora en que terminó va en el mismo paso que el gasto, arriba: así no suma una pantalla más en cada cierre.
// Se cierra con "Volver" o Escape (no tocando afuera: así no se pierde lo escrito por un toque sin querer).
// Props: orden, estado (al que pasa: Finalizada), lugar (o null si no se sabe), otrasAbiertas,
//        enviando, error (lo que contestó el servidor), onConfirmar({ cambio, comentario, numeroComentario }), onCerrar
function PopUpFinalizar({ orden, estado, lugar, otrasAbiertas = 0, enviando = false, error = '', onConfirmar, onCerrar }) {
  const id = useId()
  const ventana = useRef(null)
  const [casilla] = useState(() => casillaDelLugar(lugar, otrasAbiertas)) // se decide al abrir
  const [lugarFunciona, setLugarFunciona] = useState(casilla.marcada)
  const [gasto, setGasto] = useState(() => gastoInicial(orden.montoAproximado))
  const diferencia = textoDiferencia(gasto, orden.montoAproximado)
  const [ahora] = useState(() => new Date()) // tope del campo de hora: el momento en que se abrió
  const [horaTerminado, setHoraTerminado] = useState(() => valorHoraLocal(ahora))
  // Si no lo tocó, no se manda aunque tenga la hora puesta (por qué: ver armarFinalizacion en utils/cierreOrden.js)
  const [horaTocada, setHoraTocada] = useState(false)
  const [comentario, setComentario] = useState('')
  const [errores, setErrores] = useState({})
  // Número de comanda del comentario: el mismo en cada reintento (si el primero había llegado, no se duplica)
  const numeroComentario = useRef(nuevoNumero())
  const inputCamara = useRef(null)
  const inputGaleria = useRef(null)
  const { fotos, preparando, problema, agregar, quitar } = useFotosElegidas()
  const ocupado = enviando || preparando
  const esCelular = useEsCelular()
  const pasos = pasosDeFinalizar(casilla)
  const [paso, setPaso] = useState(pasos[0])
  const ultimoPaso = pasos[pasos.length - 1]
  const numeroDePaso = pasos.indexOf(paso) + 1
  const tituloPaso = useRef(null)
  const pasoDondeEstaElFoco = useRef(paso)

  // Foco, Escape, Tab y la página de atrás quieta (hooks/useDialogo.js)
  useDialogo(ventana, { ocupado: enviando, onCerrar })

  // Al cambiar de paso, el foco va al título del paso. En el primer render no se mueve:
  // useDialogo ya le dio el foco al título del diálogo al abrir y no hay que pelearle.
  useEffect(() => {
    if (pasoDondeEstaElFoco.current === paso) return
    pasoDondeEstaElFoco.current = paso
    tituloPaso.current?.focus()
  }, [paso])

  // En el celular se ve un solo paso; en la compu se ven todos a la vez
  const veo = (nombre) => !esCelular || paso === nombre

  function irAlSiguientePaso() {
    const siguiente = pasos[pasos.indexOf(paso) + 1]
    if (siguiente) setPaso(siguiente)
  }

  // Al corregir un campo, se borra su aviso de error
  function sinError(campo) {
    setErrores((anteriores) => {
      const nuevos = { ...anteriores }
      delete nuevos[campo]
      return nuevos
    })
  }

  function finalizar(evento) {
    evento.preventDefault()
    const armado = armarFinalizacion(estado, {
      casilla, lugarFunciona, gasto, comentario, fotos: fotos.map((foto) => foto.blob),
      horaTerminado, horaTocada, fechaCreacion: orden.fechaCreacion,
    })
    setErrores(armado.errores)
    if (hayErrores(armado.errores)) {
      // El foco va al primer campo con problema, para que se entienda qué corregir
      const primero = armado.errores.terminadoEn ? 'hora' : armado.errores.gasto ? 'gasto' : 'comentario'
      document.getElementById(`${id}-${primero}`)?.focus()
      return
    }
    onConfirmar({ cambio: armado.cambio, comentario: armado.comentario, numeroComentario: numeroComentario.current })
  }

  // Envoltorio del envío: finalizar() queda tal cual.
  function alEnviar(evento) {
    // En el celular, Enter dentro de un campo dispara el submit: si todavía no estamos
    // en el último paso, avanzamos en vez de finalizar.
    if (esCelular && paso !== ultimoPaso) {
      evento.preventDefault()
      irAlSiguientePaso()
      return
    }
    finalizar(evento)
    // Si el gasto o la hora están mal y estamos en otro paso, volvemos a ese paso (los dos van juntos) para que se vea
    // el error (finalizar ya lo guardó en errores; con el paso a la vista, el campo lo muestra).
    // La hora solo se revisa si la tocó, igual que en armarFinalizacion.
    const horaMal = horaTocada && validarHoraTerminado(horaTerminado, { fechaCreacion: orden.fechaCreacion })
    if (esCelular && paso !== 'gasto' && (validarGasto(gasto).error || horaMal)) setPaso('gasto')
  }

  const resumen = textoResumenCierre(orden, { casilla, lugarFunciona, gasto })

  return (
    <div className="popup-cierre">
      <form ref={ventana} className="popup-ventana popup-finalizar" role="dialog" aria-modal="true" aria-labelledby={`${id}-titulo`}
        aria-describedby={`${id}-ayuda`} onSubmit={alEnviar} aria-busy={ocupado} noValidate>
        <EncabezadoFormulario
          tipo="finalizar"
          icono="finalizar"
          titulo={`Finalizar la orden #${orden.id}`}
          ayuda={orden.lugarNombre ? `${orden.descripcion} · ${orden.lugarNombre}` : orden.descripcion}
          idTitulo={`${id}-titulo`}
        />

        <div className="popup-cuerpo">
          {esCelular && (
            <div className="popup-avance">
              <p className="popup-avance__texto">{numeroDePaso} de {pasos.length}</p>
              <div className="popup-avance__barra" role="progressbar" aria-label="Avance de la finalización"
                aria-valuenow={Math.round((numeroDePaso / pasos.length) * 100)} aria-valuemin="0" aria-valuemax="100">
                <div className="popup-avance__relleno" style={{ width: `${(numeroDePaso / pasos.length) * 100}%` }} />
              </div>
            </div>
          )}
          <p id={`${id}-ayuda`} className="popup-ayuda">Todo es opcional: si no completás nada, la orden se finaliza igual.</p>

          <div className="popup-columnas">
          <div className="popup-columna">

          {casilla.mostrar && veo('estado') && (
            <section className="popup-seccion" aria-labelledby={`${id}-titulo-estado`}>
              <h3 id={`${id}-titulo-estado`} ref={paso === 'estado' ? tituloPaso : null} tabIndex={-1}>Estado del lugar</h3>
              <p id={`${id}-estado-ayuda`} className="ayuda-campo">
                Hoy figura “Fuera de servicio”. Si elegís que quedó bien, vuelve a figurar como “Funciona”.
              </p>
              {/* OJO: ElegirOpcion trabaja con textos ('si' / 'no'), pero lugarFunciona es un BOOLEANO y armarFinalizacion
                  lo espera así. La traducción se hace acá, en ambos sentidos, y nunca se le pasa el texto a armarFinalizacion:
                  Boolean('no') da true, y el lugar quedaría marcado como funcionando justo cuando el capataz dijo que NO. */}
              <ElegirOpcion
                nombre="lugarFunciona"
                leyenda="¿El lugar quedó funcionando?"
                variante="filas"
                color="finalizar"
                opciones={OPCIONES_LUGAR}
                valor={lugarFunciona ? 'si' : 'no'}
                onCambiar={(evento) => setLugarFunciona(evento.target.value === 'si')}
                idAyuda={`${id}-estado-ayuda${casilla.aviso ? ` ${id}-aviso` : ''}`}
                deshabilitado={enviando}
              />
              {casilla.aviso && (
                <p id={`${id}-aviso`} className="popup-aviso">
                  <strong>{casilla.aviso}.</strong> Elegí que quedó bien solo si el lugar ya anda.
                </p>
              )}
            </section>
          )}

          {veo('gasto') && (
          <>
          <section className="popup-seccion" aria-labelledby={`${id}-titulo-hora`}>
            {/* Es el título del paso del gasto en el celular (va primero en ese paso): por eso lleva la ref y el tabIndex */}
            <h3 id={`${id}-titulo-hora`} ref={paso === 'gasto' ? tituloPaso : null} tabIndex={-1}>¿Cuándo terminó el trabajo?</h3>
            <div className="campo">
              <label htmlFor={`${id}-hora`}>Fecha y hora en que terminó</label>
              <input id={`${id}-hora`} type="datetime-local" value={horaTerminado} disabled={enviando}
                max={valorHoraLocal(ahora)} min={orden.fechaCreacion ? valorHoraLocal(orden.fechaCreacion) : undefined}
                aria-invalid={Boolean(errores.terminadoEn)}
                aria-describedby={`${id}-ayuda-hora${errores.terminadoEn ? ` ${id}-error-hora` : ''}`}
                onChange={(evento) => { setHoraTerminado(evento.target.value); setHoraTocada(true); sinError('terminadoEn') }} />
              <p id={`${id}-ayuda-hora`} className="ayuda-campo">Si lo terminaste antes de cargarlo, corregí la hora.</p>
              {errores.terminadoEn && <p id={`${id}-error-hora`} className="error-campo">{errores.terminadoEn}</p>}
            </div>
          </section>

          <section className="popup-seccion" aria-labelledby={`${id}-titulo-gasto`}>
            <h3 id={`${id}-titulo-gasto`}>Gastos</h3>
            <div className="campo">
              <label htmlFor={`${id}-gasto`}>¿Cuánto se gastó en total? <span className="opcional">(opcional)</span></label>
              <div className="entrada-con-prefijo">
                <span aria-hidden="true">$</span>
                <input id={`${id}-gasto`} type="text" inputMode="decimal" autoComplete="off" placeholder="0"
                  value={gasto} disabled={enviando} aria-invalid={Boolean(errores.gasto)}
                  aria-describedby={`${id}-ayuda-gasto ${id}-diferencia${errores.gasto ? ` ${id}-error-gasto` : ''}`}
                  onChange={(evento) => { setGasto(evento.target.value); sinError('gasto') }} />
              </div>
              <p id={`${id}-ayuda-gasto`} className="ayuda-campo">Contá también nafta, materiales o repuestos.</p>
              {/* La diferencia con lo declarado, en vivo (el lector de pantalla la lee cuando cambia) */}
              <div className="popup-pastillas">
                <p className="popup-pastilla popup-monto">{textoMontoDeclarado(orden.montoAproximado)}</p>
                <p id={`${id}-diferencia`} className="popup-pastilla popup-diferencia" aria-live="polite">{diferencia}</p>
              </div>
              {errores.gasto && <p id={`${id}-error-gasto`} className="error-campo">{errores.gasto}</p>}
            </div>
          </section>
          </>
          )}
          </div>

          <div className="popup-columna">
          {veo('evidencia') && (
          <section className="popup-seccion" aria-labelledby={`${id}-titulo-evidencia`}>
            <h3 id={`${id}-titulo-evidencia`} ref={paso === 'evidencia' ? tituloPaso : null} tabIndex={-1}>Evidencia del trabajo</h3>
            <div className="campo">
              <label htmlFor={`${id}-comentario`}>Comentario <span className="opcional">(opcional)</span></label>
              <textarea id={`${id}-comentario`} rows={3} maxLength={MAX_TEXTO} value={comentario} disabled={enviando}
                placeholder="Ej: Se cambió la lámpara. Falta pintar el poste."
                aria-invalid={Boolean(errores.comentario)}
                aria-describedby={`${id}-contador${errores.comentario ? ` ${id}-error-comentario` : ''}`}
                onChange={(evento) => { setComentario(evento.target.value); sinError('comentario') }} />
              <p id={`${id}-contador`} className="ayuda-campo">{contadorTexto(comentario)} · Se guarda en “Comentarios y fotos” de la OT.</p>
              {errores.comentario && <p id={`${id}-error-comentario`} className="error-campo">{errores.comentario}</p>}
            </div>

            {fotos.length > 0 && (
              <ul className="popup-fotos" aria-label="Fotos para agregar">
                {fotos.map((foto, indice) => (
                  <li key={foto.clave}>
                    <img src={foto.vista} alt={`Foto ${indice + 1} para agregar`} />
                    <button type="button" className="boton-quitar-foto" onClick={() => quitar(foto.clave)}
                      disabled={enviando} aria-label={`Quitar la foto ${indice + 1}`}>
                      <Icono nombre="cerrar" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {/* "Sacar foto" abre la cámara del celular; "Elegir fotos", la galería (en la compu, el explorador) */}
            <input ref={inputCamara} type="file" accept="image/*" capture="environment" hidden onChange={agregar} />
            <input ref={inputGaleria} type="file" accept="image/*" multiple hidden onChange={agregar} />
            <div className="popup-botones-fotos">
              <button type="button" className="boton boton-secundario" disabled={ocupado || fotosQueQuedan(fotos.length) === 0}
                onClick={() => inputCamara.current?.click()}>
                <Icono nombre="camara" />Sacar foto
              </button>
              <button type="button" className="boton boton-secundario" disabled={ocupado || fotosQueQuedan(fotos.length) === 0}
                onClick={() => inputGaleria.current?.click()}>
                <Icono nombre="foto" />Elegir fotos
              </button>
            </div>
            <p className="ayuda-campo" aria-live="polite">
              {preparando ? 'Preparando fotos…' : problema || 'Hasta 5 fotos. Se achican antes de enviarlas.'}
            </p>
          </section>
          )}
          </div>
          </div>

          <div aria-live="assertive" aria-atomic="true">
            {error && <p className="mensaje mensaje-error" role="alert">{error}</p>}
          </div>
        </div>

        <footer className="popup-pie">
          {(!esCelular || paso === ultimoPaso) && (
            <p className="popup-resumen" aria-live="polite">Vas a cerrar: <strong>{resumen}</strong></p>
          )}
          <div className="popup-pie__botones">
            <button type="button" className="boton boton-secundario" onClick={onCerrar} disabled={enviando}>
              <Icono nombre="volver" />Volver
            </button>
            {/* key distinta en cada botón: así React no reutiliza el mismo botón al pasar de "Siguiente" a "Finalizar" (cambiaría a submit en pleno clic y enviaría) */}
            {esCelular && paso !== ultimoPaso ? (
              <button key="siguiente" type="button" className="boton-formulario boton-formulario--finalizar" onClick={irAlSiguientePaso}>
                Siguiente
              </button>
            ) : (
              <button key="finalizar" type="submit" className="boton-formulario boton-formulario--finalizar" disabled={ocupado}>
                {enviando ? <span className="indicador-carga" aria-hidden="true" /> : <Icono nombre="guardar" />}
                {enviando ? 'Finalizando…' : 'Finalizar la orden'}
              </button>
            )}
          </div>
        </footer>
      </form>
    </div>
  )
}

export default PopUpFinalizar
