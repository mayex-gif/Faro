import Icono from './Icono'
import { useTema } from '../hooks/useTema'
import '../estilos-tema.css'

// La luna / el sol de la barra de arriba: pasa de modo claro a oscuro y vuelve.
// En el celular, con la sesión iniciada, es una opción del menú del avatar (BarraUsuario.jsx).
function BotonTema() {
  const { oscuro, cambiar } = useTema()
  return (
    <button type="button" className="boton-tema" onClick={cambiar} aria-label="Modo oscuro" aria-pressed={oscuro}
      title={oscuro ? 'Pasar a modo claro' : 'Pasar a modo oscuro'}>
      <Icono nombre="luna" />
      <Icono nombre="sol" />
    </button>
  )
}

export default BotonTema
