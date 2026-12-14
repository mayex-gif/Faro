import Icono from './Icono'
import { aspectoDelTipo } from '../utils/historia'

// La pastilla del tipo de trabajo (ícono + nombre), con el mismo color en toda la app.
// Lleva su propia clase .tipo-*, así trae su franja y su texto y se ve bien en cualquier lado.
// Un tipo desconocido se ve como "Otro". Para tipos de lugar o roles se sigue usando .tipo-lugar.
function PastillaTipoTrabajo({ tipo }) {
  const aspecto = aspectoDelTipo(tipo)
  return <span className={`pastilla-tipo ${aspecto.clase}`}><Icono nombre={aspecto.icono} />{aspecto.etiqueta}</span>
}

export default PastillaTipoTrabajo
