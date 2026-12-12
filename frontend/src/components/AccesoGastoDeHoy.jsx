import { useEffect, useState } from 'react'
import { obtenerResumenDeHoy } from '../api/gastoDiario'
import useEsCelular from '../hooks/useEsCelular'
import { formatearPesos } from '../utils/cierreOrden'
import Icono from './Icono'
import '../estilos-gasto-diario.css'

// El botón "Gasto de hoy $ 45.500" del encabezado de Trabajos (solo el encargado, solo en la compu).
// En el celular no se muestra ni se pide nada: ahí se entra por el menú Más → "Gasto del día".
// Si el resumen no llega (sin señal, error), el botón queda sin monto: nunca rompe la página ni muestra un error grande.
// Props: onAbrir() (lleva a la página Gasto del día); variante="mapa" lo deja flotando sobre el mapa, debajo de "Agregar lugar"
function AccesoGastoDeHoy({ onAbrir, variante }) {
  const esCelular = useEsCelular()
  const [total, setTotal] = useState(null)

  useEffect(() => {
    if (esCelular) return
    let vigente = true
    obtenerResumenDeHoy()
      .then((resumen) => { if (vigente && Number.isFinite(Number(resumen?.total))) setTotal(Number(resumen.total)) })
      .catch(() => { /* el botón queda sin monto */ })
    return () => { vigente = false }
  }, [esCelular])

  if (esCelular) return null
  const monto = total == null ? '' : formatearPesos(total)
  return (
    <button type="button" className={variante === 'mapa' ? 'boton boton-secundario acceso-gasto-hoy acceso-gasto-mapa' : 'boton boton-secundario acceso-gasto-hoy'} onClick={onAbrir}
      aria-label={monto ? `Ver el gasto de hoy: ${monto}` : 'Ver el gasto de hoy'}>
      <Icono nombre="caja" />Gasto de hoy{monto && <strong>{monto}</strong>}
    </button>
  )
}

export default AccesoGastoDeHoy
