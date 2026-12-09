// Grupo de botones grandes para elegir UNA opción (tipo de trabajo, origen, prioridad).
// Por debajo son radios nativos: el teclado (Tab y flechas) y el lector de pantalla
// funcionan solos, sin JavaScript extra. El radio real queda escondido pero sigue enfocable.
//
// Le avisa al formulario con un evento "falso" { target: { name, value } },
// que es justo lo que lee cambiar() de FormularioOrden. Por eso se le pasa directo:
//   <ElegirOpcion
//     nombre="tipo"
//     leyenda="Tipo de trabajo"
//     opciones={TIPOS_TRABAJO}
//     valor={datos.tipo}
//     onCambiar={cambiar}
//     error={errores.tipo}
//     idAyuda="ayuda-tipo"
//   />
// Si hay error, el componente lo dibuja él mismo (<p class="error-campo" id="error-tipo">),
// así accesibilidad('tipo') del formulario sigue apuntando al lugar correcto.
//
// Variantes: 'tarjetas' (ícono arriba), 'pastillas' (solo texto), 'prioridad' (con puntito de color)
// y 'filas' (una por renglón, con ejemplo o ayuda debajo; para el celular).
// Con obligatorio se agrega el asterisco (decorativo) y aria-required al grupo: el formulario usa noValidate,
// así que el aviso para el lector de pantalla va en el fieldset, no en cada radio.
// Cada opción puede traer icono, ejemplo, ayuda y color; si no los trae, esa parte no se dibuja.
//
// Los estilos viven en estilos-formularios.css: el componente que use esto tiene que importar esa hoja.

import Icono from './Icono'

// Mapa variante -> clase. Así una prop inesperada nunca se convierte en una clase cualquiera.
const CLASES_VARIANTE = {
  tarjetas: 'elegir-opcion--tarjetas',
  pastillas: 'elegir-opcion--pastillas',
  prioridad: 'elegir-opcion--prioridad',
  filas: 'elegir-opcion--filas',
}

// Mapa color del formulario -> clase (por defecto, el de "crear").
const CLASES_COLOR = {
  crear: '',
  lugar: 'elegir-opcion--lugar',
  finalizar: 'elegir-opcion--finalizar',
}

function ElegirOpcion({
  nombre,
  leyenda,
  opciones,
  valor,
  onCambiar,
  variante = 'tarjetas',
  color = 'crear',
  error,
  idAyuda,
  deshabilitado = false,
  obligatorio = false,
}) {
  const varianteValida = Object.hasOwn(CLASES_VARIANTE, variante) ? variante : 'tarjetas'
  const claseVariante = CLASES_VARIANTE[varianteValida]
  const conIcono = varianteValida === 'tarjetas'
  const conPunto = varianteValida === 'prioridad'
  const conDetalle = varianteValida === 'filas'
  const claseColor = Object.hasOwn(CLASES_COLOR, color) ? CLASES_COLOR[color] : ''
  const idDescripcion = error ? `error-${nombre}` : idAyuda

  return (
    <>
      <fieldset
        className={`elegir-opcion ${claseVariante} ${claseColor}${error ? ' elegir-opcion--con-error' : ''}`.trim()}
        disabled={deshabilitado}
        aria-describedby={idDescripcion}
        aria-required={obligatorio ? 'true' : undefined}
      >
        <legend className="elegir-opcion__leyenda">
          {leyenda}{obligatorio && <> <span aria-hidden="true">*</span></>}
        </legend>
        <div className="elegir-opcion__lista">
          {opciones.map((opcion) => {
            const elegida = opcion.valor === valor
            const detalle = conDetalle ? opcion.ejemplo || opcion.ayuda : undefined
            return (
              <label
                key={opcion.valor}
                className={`opcion-elegir${elegida ? ' opcion-elegir--elegida' : ''}`}
                style={conPunto && opcion.color ? { '--color-punto': opcion.color } : undefined}
              >
                <input
                  type="radio"
                  className="opcion-elegir__radio"
                  name={nombre}
                  value={opcion.valor}
                  checked={elegida}
                  onChange={() => onCambiar({ target: { name: nombre, value: opcion.valor } })}
                  aria-invalid={Boolean(error)}
                />
                {conIcono && opcion.icono && <Icono nombre={opcion.icono} className="opcion-elegir__icono" />}
                <span className="opcion-elegir__textos">
                  <span className="opcion-elegir__etiqueta">
                    {conPunto && opcion.color && <span className="opcion-elegir__punto" aria-hidden="true" />}
                    {opcion.etiqueta}
                  </span>
                  {detalle && <span className="opcion-elegir__detalle">{detalle}</span>}
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>
      {error && <p className="error-campo" id={`error-${nombre}`}>{error}</p>}
    </>
  )
}

export default ElegirOpcion
