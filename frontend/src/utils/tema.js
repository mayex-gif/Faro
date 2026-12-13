// Modo claro u oscuro. Los colores están en index.css: acá solo se prende data-tema="oscuro" en <html>.
// La elección se recuerda en este navegador. Al abrir la página la aplica un script chiquito en index.html
// y en sin-conexion.html (usan la misma clave), antes de dibujar, para que no haya un destello blanco.
export const CLAVE_TEMA = 'faro-tema'
const EVENTO_TEMA = 'faro:tema'

export function esOscuro() {
  return document.documentElement.dataset.tema === 'oscuro'
}

function aplicar(oscuro) {
  if (oscuro) document.documentElement.dataset.tema = 'oscuro'
  else delete document.documentElement.dataset.tema
  window.dispatchEvent(new Event(EVENTO_TEMA))
}

export function cambiarTema() {
  const oscuro = !esOscuro()
  aplicar(oscuro)
  try {
    localStorage.setItem(CLAVE_TEMA, oscuro ? 'oscuro' : 'claro')
  } catch { /* sin almacenamiento (modo privado, permisos): dura solo esta visita */ }
}

// Avisa cuando cambia, también si se cambió en otra pestaña. Devuelve la función que deja de avisar.
export function escucharTema(avisar) {
  const desdeOtraPestana = (evento) => { if (evento.key === CLAVE_TEMA) aplicar(evento.newValue === 'oscuro') }
  window.addEventListener(EVENTO_TEMA, avisar)
  window.addEventListener('storage', desdeOtraPestana)
  return () => {
    window.removeEventListener(EVENTO_TEMA, avisar)
    window.removeEventListener('storage', desdeOtraPestana)
  }
}
