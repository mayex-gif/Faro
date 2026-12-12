// Iconos decorativos: las acciones siempre tienen también una etiqueta de texto.
import { TRAZOS_ICONOS } from '../utils/trazosIconos'

function Icono({ nombre, className = '' }) {
  return (
    <svg className={`icono ${className}`} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" focusable="false">
      <path d={TRAZOS_ICONOS[nombre]} />
    </svg>
  )
}

export default Icono
