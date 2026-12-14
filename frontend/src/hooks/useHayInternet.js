import { useEffect, useState } from 'react'

// true mientras el celular tiene conexión; se actualiza solo cuando se corta o vuelve la señal.
// (navigator.onLine !== false: si el navegador no lo informa, se asume que hay.)
function useHayInternet() {
  const [hayInternet, setHayInternet] = useState(() => navigator.onLine !== false)

  useEffect(() => {
    function actualizar() { setHayInternet(navigator.onLine !== false) }
    window.addEventListener('online', actualizar)
    window.addEventListener('offline', actualizar)
    return () => {
      window.removeEventListener('online', actualizar)
      window.removeEventListener('offline', actualizar)
    }
  }, [])

  return hayInternet
}

export default useHayInternet
