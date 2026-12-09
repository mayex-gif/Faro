// Franja de color que va arriba de cada formulario, como el cartel de una puerta:
// de un vistazo se sabe en qué formulario estás (crear, lugar, finalizar, cancelar, ajustes).
// Solo muestra cosas: no guarda estado ni hace cuentas.
//
// Ejemplo de uso:
//   <EncabezadoFormulario
//     tipo="crear"
//     icono="orden"
//     titulo="Nueva orden de trabajo"
//     ayuda="Completá los datos del trabajo."
//     etiqueta="En edición"
//     idTitulo="titulo-orden"
//   />
//   <form aria-labelledby="titulo-orden" aria-describedby="titulo-orden-ayuda"> ... </form>
//
// Los estilos viven en estilos-formularios.css: el componente que use esta franja
// tiene que importar esa hoja.

import Icono from './Icono'

// Mapa tipo -> clase. Así una prop inesperada nunca se convierte en una clase cualquiera.
const CLASES_TIPO = {
  crear: 'encabezado-formulario--crear',
  lugar: 'encabezado-formulario--lugar',
  finalizar: 'encabezado-formulario--finalizar',
  cancelar: 'encabezado-formulario--cancelar',
  ajustes: 'encabezado-formulario--ajustes',
}

function EncabezadoFormulario({ tipo = 'crear', icono, titulo, ayuda, etiqueta, idTitulo }) {
  const claseTipo = Object.hasOwn(CLASES_TIPO, tipo) ? CLASES_TIPO[tipo] : CLASES_TIPO.crear
  const idAyuda = idTitulo ? `${idTitulo}-ayuda` : undefined

  return (
    <header className={`encabezado-formulario ${claseTipo}`}>
      <span className="encabezado-formulario__icono">
        <Icono nombre={icono} className="icono-formulario" />
      </span>
      <div className="encabezado-formulario__textos">
        {/* h2: el h1 de la página ya lo pone la pantalla; este título es una sección dentro de ella. */}
        <h2 id={idTitulo} className="titulo-formulario">{titulo}</h2>
        {ayuda && <p id={idAyuda} className="encabezado-formulario__ayuda">{ayuda}</p>}
      </div>
      {etiqueta && <span className="encabezado-formulario__etiqueta">{etiqueta}</span>}
    </header>
  )
}

export default EncabezadoFormulario
