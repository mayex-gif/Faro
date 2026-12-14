import { useEffect, useState } from 'react'

// Hasta este ancho la pantalla se considera "de celular": los formularios pasan a mostrar una pregunta por pantalla.
// 760 es el mismo corte que ya usan App.css y estilos-formularios.css en su @media: así el diseño y el JavaScript
// siempre coinciden en qué es un celular.
const CONSULTA = '(max-width: 760px)'

// Devuelve true mientras la pantalla es de celular y se actualiza si cambia (girar el celular, achicar la ventana).
function useEsCelular() {
  const [esCelular, setEsCelular] = useState(() => window.matchMedia(CONSULTA).matches)

  useEffect(() => {
    const consulta = window.matchMedia(CONSULTA)
    const alCambiar = () => setEsCelular(consulta.matches)
    consulta.addEventListener('change', alCambiar)
    return () => consulta.removeEventListener('change', alCambiar)
  }, [])

  return esCelular
}

export default useEsCelular
