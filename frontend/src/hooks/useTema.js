import { useSyncExternalStore } from 'react'
import { cambiarTema, escucharTema, esOscuro } from '../utils/tema'

// { oscuro, cambiar }: si está prendido el modo oscuro, y la función que lo prende o lo apaga
export function useTema() {
  return { oscuro: useSyncExternalStore(escucharTema, esOscuro), cambiar: cambiarTema }
}
