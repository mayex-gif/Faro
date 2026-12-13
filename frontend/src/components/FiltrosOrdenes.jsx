import { useState } from 'react'
import Icono from './Icono'
import MenuDesplegable from './MenuDesplegable'
import useEsCelular from '../hooks/useEsCelular'
import { ORIGENES, PRIORIDADES, TIPOS_TRABAJO } from '../utils/ordenesTrabajo'
import { ESTADO_ABIERTAS, rangoFechasValido, textoPastilla } from '../utils/filtrosOrdenes'

// Una pastilla del celular: un botón con el filtro (y su valor, si hay uno elegido) que abre la lista de opciones.
// "Todos" tiene la clave 'todos' y borra el filtro. Elegida, la pastilla cambia de borde y de texto (no solo de color).
function PastillaFiltro({ nombre, valor, opciones, onElegir }) {
  const elegido = valor !== ''
  const texto = textoPastilla(nombre, valor, opciones.map((o) => ({ valor: o.clave, nombre: o.titulo })))
  return (
    <MenuDesplegable
      claseBoton={elegido ? 'pastilla-filtro pastilla-filtro-activa' : 'pastilla-filtro'}
      etiqueta={elegido ? `${nombre}: ${texto}` : undefined}
      contenidoBoton={<>{texto}<Icono nombre="abajo" /></>}
      opciones={opciones} claveActual={elegido ? valor : 'todos'}
      onElegir={(clave) => onElegir(clave === 'todos' ? '' : clave)} />
  )
}

// Los controles avisan a la página; la lógica está en utils/filtrosOrdenes.js.
function FiltrosOrdenes({ filtros, lugares, estados = [], onCambiar, onLimpiar }) {
  const hayFiltros = Object.values(filtros).some((valor) => valor !== '')
  const rangoValido = rangoFechasValido(filtros)
  // En el celular (≤ 760 px) queda a la vista solo el buscador: los otros siete filtros se abren con un botón,
  // así la lista no queda dos pantallas más abajo. En la compu el botón no se muestra y los filtros están siempre.
  const [abiertos, setAbiertos] = useState(false)
  const esCelular = useEsCelular()
  // En el celular Estado, Prioridad y Tipo son pastillas aparte: "Más filtros" cuenta solo los demás
  const pastillas = ['texto', 'estadoId', 'prioridad', 'tipo']
  const otrosActivos = Object.entries(filtros).filter(([clave, valor]) => !(esCelular ? pastillas : ['texto']).includes(clave) && valor !== '').length

  function cambiar(evento) {
    const { name, value } = evento.target
    onCambiar({ ...filtros, [name]: value })
  }

  function elegir(nombre, valor) {
    onCambiar({ ...filtros, [nombre]: valor })
  }

  // Los campos se arman una sola vez: la compu los muestra todos juntos y el celular separa Estado, Prioridad y Tipo en pastillas
  const campoBusqueda = (
    <div className="campo filtro-busqueda">
      <label htmlFor="filtro-orden-texto">Buscar una orden</label>
      <input id="filtro-orden-texto" name="texto" type="search"
        value={filtros.texto} onChange={cambiar}
        placeholder="Descripción, lugar o número de orden" />
    </div>
  )
  const campoEstado = estados.length > 0 && (
    <div className="campo">
      <label htmlFor="filtro-orden-estado">Estado</label>
      <select id="filtro-orden-estado" name="estadoId" value={filtros.estadoId} onChange={cambiar}>
        <option value="">Todos los estados</option>
        {estados.map((estado) => (
          <option key={estado.id} value={estado.id}>{estado.nombre}</option>
        ))}
      </select>
    </div>
  )
  const campoPrioridad = (
    <div className="campo">
      <label htmlFor="filtro-orden-prioridad">Prioridad</label>
      <select id="filtro-orden-prioridad" name="prioridad" value={filtros.prioridad} onChange={cambiar}>
        <option value="">Todas las prioridades</option>
        {PRIORIDADES.map((opcion) => (
          <option key={opcion.valor} value={opcion.valor}>{opcion.etiqueta}</option>
        ))}
      </select>
    </div>
  )
  const campoTipo = (
    <div className="campo">
      <label htmlFor="filtro-orden-tipo">Tipo de trabajo</label>
      <select id="filtro-orden-tipo" name="tipo" value={filtros.tipo} onChange={cambiar}>
        <option value="">Todos los tipos</option>
        {TIPOS_TRABAJO.map((opcion) => (
          <option key={opcion.valor} value={opcion.valor}>{opcion.etiqueta}</option>
        ))}
      </select>
    </div>
  )
  // Origen, fechas y Lugar
  const camposDelFinal = (
    <>
      <div className="campo">
        <label htmlFor="filtro-orden-origen">Origen</label>
        <select id="filtro-orden-origen" name="origen" value={filtros.origen} onChange={cambiar}>
          <option value="">Todos los orígenes</option>
          {ORIGENES.map((opcion) => (
            <option key={opcion.valor} value={opcion.valor}>{opcion.etiqueta}</option>
          ))}
        </select>
      </div>
      <div className="campo">
        <label htmlFor="filtro-orden-desde">Creada desde</label>
        <input id="filtro-orden-desde" name="desde" type="date"
          value={filtros.desde} onChange={cambiar}
          aria-invalid={!rangoValido}
          aria-describedby={rangoValido ? 'ayuda-fechas-ordenes' : 'error-fechas-ordenes'} />
      </div>
      <div className="campo">
        <label htmlFor="filtro-orden-hasta">Creada hasta</label>
        <input id="filtro-orden-hasta" name="hasta" type="date"
          value={filtros.hasta} onChange={cambiar}
          aria-invalid={!rangoValido}
          aria-describedby={rangoValido ? 'ayuda-fechas-ordenes' : 'error-fechas-ordenes'} />
      </div>
      <div className="campo">
        <label htmlFor="filtro-orden-lugar">Lugar</label>
        <select id="filtro-orden-lugar" name="lugarId" value={filtros.lugarId} onChange={cambiar}>
          <option value="">Todos los lugares</option>
          {lugares.map((lugar) => (
            <option key={lugar.id} value={lugar.id}>{lugar.nombre}</option>
          ))}
        </select>
      </div>
    </>
  )

  return (
    <section className={abiertos ? 'bloque-filtros' : 'bloque-filtros filtros-plegados'} aria-labelledby="titulo-filtros-ordenes">
      <div className="filtros-encabezado">
        <div>
          <h3 id="titulo-filtros-ordenes">Buscar y filtrar órdenes</h3>
          <p>Combiná los criterios para encontrar el trabajo que necesitás consultar.</p>
        </div>
        {hayFiltros && (
          <button type="button" className="boton boton-secundario" onClick={onLimpiar}>
            Limpiar filtros
          </button>
        )}
      </div>

      {esCelular ? (
        <>
          <div className="filtros filtros-ordenes">{campoBusqueda}</div>
          <div className="pastillas-filtros">
            {estados.length > 0 && <PastillaFiltro nombre="Estado" valor={filtros.estadoId} onElegir={(valor) => elegir('estadoId', valor)}
              opciones={[{ clave: 'todos', titulo: 'Todos' }, { clave: ESTADO_ABIERTAS, titulo: 'Abiertas' },
                ...estados.map((estado) => ({ clave: String(estado.id), titulo: estado.nombre }))]} />}
            <PastillaFiltro nombre="Prioridad" valor={filtros.prioridad} onElegir={(valor) => elegir('prioridad', valor)}
              opciones={[{ clave: 'todos', titulo: 'Todas' }, ...PRIORIDADES.map((o) => ({ clave: o.valor, titulo: o.etiqueta }))]} />
            <PastillaFiltro nombre="Tipo" valor={filtros.tipo} onElegir={(valor) => elegir('tipo', valor)}
              opciones={[{ clave: 'todos', titulo: 'Todos' }, ...TIPOS_TRABAJO.map((o) => ({ clave: o.valor, titulo: o.etiqueta }))]} />
          </div>
          <div className="filtros filtros-ordenes" id="filtros-ordenes-campos">{camposDelFinal}</div>
        </>
      ) : (
        <div className="filtros filtros-ordenes" id="filtros-ordenes-campos">
          {campoBusqueda}
          {campoEstado}
          {campoPrioridad}
          {campoTipo}
          {camposDelFinal}
        </div>
      )}
      <button type="button" className="boton boton-secundario boton-mas-filtros" aria-expanded={abiertos}
        aria-controls="filtros-ordenes-campos" onClick={() => setAbiertos((anterior) => !anterior)}>
        <Icono nombre="abajo" className={abiertos ? 'icono-girado' : ''} />
        {abiertos ? 'Menos filtros' : `Más filtros${otrosActivos > 0 ? ` (${otrosActivos} en uso)` : ''}`}
      </button>
      <p className="ayuda-campo" id="ayuda-fechas-ordenes">
        El rango usa la fecha de creación e incluye ambos días. Podés completar una sola fecha.
      </p>
      {!rangoValido && (
        <p className="error-campo" id="error-fechas-ordenes" role="alert">
          La fecha “hasta” debe ser igual o posterior a la fecha “desde”.
        </p>
      )}
    </section>
  )
}

export default FiltrosOrdenes
