import Icono from './Icono'
import MenuDesplegable from './MenuDesplegable'
import { useSesion } from '../context/useSesion'
import { useColaCambios } from '../hooks/useColaCambios'
import useEsCelular from '../hooks/useEsCelular'
import { useTema } from '../hooks/useTema'
import { NOMBRES_ROL } from '../utils/permisos'
import { inicialesDe } from '../utils/usuarios'

// Props opcionales (solo las usa el celular):
// - onAyuda: abre la ayuda de la pantalla; si falta, el menú no ofrece "Ayuda"
// - volverA: ref que se le pone al botón del avatar, para devolverle el foco al cerrar la ayuda
function BarraUsuario({ onAyuda, volverA }) {
  const { usuario, logout } = useSesion()
  const esCelular = useEsCelular()
  const { oscuro, cambiar } = useTema()
  // Cambios hechos sin señal que todavía no llegaron (o que hay que revisar): siempre a la vista
  const { pendientes, conflictos } = useColaCambios(usuario)
  const texto = [pendientes > 0 && `${pendientes} sin enviar`, conflictos > 0 && `${conflictos} para revisar`]
    .filter(Boolean).join(' · ')

  // En el celular: un solo botón con las iniciales; el nombre, el rol, la ayuda y "Cerrar sesión" van adentro del menú
  if (esCelular) {
    const opciones = [
      ...(onAyuda ? [{ clave: 'ayuda', titulo: 'Ayuda de esta pantalla', icono: 'comentario' }] : []),
      { clave: 'tema', titulo: oscuro ? 'Modo claro' : 'Modo oscuro', icono: oscuro ? 'sol' : 'luna' },
      { clave: 'salir', titulo: 'Cerrar sesión', icono: 'volver' },
    ]
    const etiqueta = `Tu cuenta: ${usuario.nombre} ${usuario.apellido}${texto ? `, ${texto}` : ''}`
    return (
      <div className="barra-usuario">
        <MenuDesplegable refBoton={volverA} claseBoton="boton-avatar" etiqueta={etiqueta}
          contenidoBoton={<>
            <span aria-hidden="true">{inicialesDe(usuario)}</span>
            {(pendientes > 0 || conflictos > 0) && (
              <span className={conflictos > 0 ? 'avatar-puntito avatar-puntito-revisar' : 'avatar-puntito'} aria-hidden="true">
                {conflictos > 0 ? conflictos : pendientes}
              </span>
            )}
          </>}
          encabezado={<>
            <span className="usuario-nombre">{usuario.nombre} {usuario.apellido}</span>
            <span className="usuario-rol">{NOMBRES_ROL[usuario.rol]}</span>
            {texto && <span className="usuario-cola"><Icono nombre={conflictos > 0 ? 'editar' : 'historial'} />{texto}</span>}
          </>}
          opciones={opciones}
          onElegir={(clave) => {
            if (clave === 'ayuda') onAyuda()
            else if (clave === 'tema') cambiar()
            else if (clave === 'salir') logout()
          }} />
        {texto && <span className="solo-lectores" role="status">Cambios guardados en este celular: {texto}</span>}
      </div>
    )
  }

  return (
    <div className="barra-usuario">
      {texto && <span className={conflictos > 0 ? 'contador-cola contador-cola-revisar' : 'contador-cola'}
        role="status" aria-label={`Cambios guardados en este celular: ${texto}`} title={texto}>
        <Icono nombre={conflictos > 0 ? 'editar' : 'historial'} />
        <span aria-hidden="true">{conflictos > 0 ? conflictos : pendientes}</span>
        <span className="contador-cola-texto" aria-hidden="true">{conflictos > 0 ? 'para revisar' : 'sin enviar'}</span>
      </span>}
      <div className="usuario-datos">
        <span className="usuario-nombre">{usuario.nombre} {usuario.apellido}</span>
        <span className="usuario-rol">{NOMBRES_ROL[usuario.rol]}</span>
      </div>
      <button type="button" className="nav-enlace usuario-salir" onClick={logout}>Cerrar sesión</button>
    </div>
  )
}

export default BarraUsuario
