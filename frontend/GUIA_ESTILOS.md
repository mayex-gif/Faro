# Guía de interfaz de FARO

Esta guía documenta la base visual de Infraestructura y Órdenes de trabajo.
Sirve para mantener coherencia al desarrollar los siguientes módulos.
No agrega funcionalidades al alcance aprobado.

## Criterio de diseño

El usuario del corralón necesita identificar un lugar, registrar sus datos y consultar
su estado con pocos pasos. Por eso la pantalla presenta un título claro, un formulario
dividido en información y ubicación, y un listado con acciones explícitas.

- RNF01 (usabilidad): etiquetas visibles, ayudas persistentes y mensajes comprensibles.
- RNF03 (compatibilidad): formulario adaptable y tabla desplazable dentro de su panel.
- RNF08 (mantenibilidad): React y CSS comunes, componentes pequeños y sin nuevas dependencias.

La navegación incluye solamente los módulos implementados. No se muestran accesos
a pantallas inexistentes, indicadores inventados ni datos de demostración permanentes.

## Paleta

Los cuatro colores de marca provienen del Plan de Proyecto:

| Variable CSS | Color | Aplicación |
| --- | --- | --- |
| `--marca-naranja` | `#EA6A25` | Marca, acentos y acción principal |
| `--marca-cian` | `#1B9FB5` | Identidad y borde de edición |
| `--marca-celeste` | `#5FC0D8` | Acento de navegación sobre fondo oscuro |
| `--blanco` | `#FFFFFF` | Superficies del formulario y listado |

Los colores complementarios están definidos en `src/index.css`:
texto oscuro, texto secundario, fondo gris claro, lateral oscuro y enlace cian oscuro.
Son tonos de apoyo de la interfaz, no cambios en la identidad aprobada.

El naranja de marca lleva texto oscuro en los botones para asegurar legibilidad.
El verde y el rojo representan estados operativos y mensajes, siempre acompañados
por texto: el usuario no necesita distinguir solamente el color.

El logotipo de `public/logo-faro.png` es la imagen extraída del Plan de Proyecto.
Se utiliza sin modificar su contenido.

## Modo oscuro

Se prende con la luna de la barra de arriba (`components/BotonTema.jsx`); en el celular, desde el menú del avatar.
FARO arranca en claro y la elección se recuerda en cada navegador (`utils/tema.js`).

Funciona cambiando variables: `<html data-tema="oscuro">` activa otro juego de valores en `src/index.css`. Por eso:

- **No escribas colores sueltos** en las hojas de estilo ni en los gráficos: usá una variable. Un color suelto queda
  igual en los dos modos, y ahí aparecen los fondos blancos o el texto que no se lee.
- **`--superficie` no es `--blanco`.** El fondo de un panel, campo o tarjeta es `--superficie` (blanco en claro, petróleo
  en oscuro). `--blanco` es blanco siempre: texto sobre azul o verde, el fondo del logo.
- **Lo elegido:** `--seleccion` si es fondo (lleva texto blanco) y `--marcado` si es texto o borde.
- **Mensajes y etiquetas:** `--tinte-*` para el fondo, `--borde-*` para el borde.
- **Estado de una OT:** su color lo elige el municipio. Usá la clase `.estado-orden` con `--color-estado`; en oscuro se aclara solo.
- El mapa también se oscurece. "Modo noche" (pestaña Luminarias) es otra cosa: muestra cuáles alumbran, y anda en los dos modos.
- Al imprimir, la hoja sale siempre clara.

Si se agrega una variable de color, hay que darle valor en los dos modos y medir el contraste (4.5:1 para texto).

## Tipografía y tamaños

- Fuente: Segoe UI y alternativas del sistema, todas sans serif. No depende de una descarga.
- Texto base: 16 px.
- Título de pantalla: entre 28 y 34 px según el ancho disponible.
- Títulos de panel: 18 px.
- Etiquetas, ayudas y datos: entre 12 y 15 px, con contraste y jerarquía.
- Campos y botones: altura mínima de 44 px.
- Espacios principales: 8, 16, 24 y 32 px.
- Paneles: esquinas de 12 px; controles: 7 u 8 px.

Las variables comunes se reutilizan desde `src/index.css`.
La estructura específica del módulo se encuentra en `src/App.css`.

## Componentes a reutilizar

### Encabezado de pantalla
Un único `h1`, una descripción breve y un contexto de módulo.
Los títulos deben describir la tarea con lenguaje municipal, no técnico.

### Panel
Usar `.panel` y `.panel-encabezado` para agrupar una tarea o información relacionada.
Evitar mezclar controles sin una jerarquía de títulos.

### Formulario
Conservar una etiqueta visible para cada control y relacionarla con `htmlFor` e `id`.
Las ayudas se muestran debajo del campo y se vinculan con `aria-describedby`.
Los campos obligatorios llevan asterisco y atributos HTML correspondientes.
Los ejemplos no reemplazan las etiquetas.

Durante el guardado se deshabilitan los controles y se indica “Guardando…”.
Si falla la solicitud se conservan los datos ingresados.
La edición se identifica por título, borde y texto, e incluye una acción de cancelación.

### Formularios con identidad
Cada tipo de formulario tiene su color, para que de un vistazo se sepa en cuál se está. Los colores están en
`src/index.css` como variables `--formulario-*`. Cada familia tiene cuatro: el color, el color del texto que va
encima, un tinte claro (fondo de la opción elegida) y un tono fuerte (texto sobre el tinte).

| Tipo | Para qué se usa | Color | Texto encima |
| --- | --- | --- | --- |
| `crear` | Crear o editar una orden y su programación | `--formulario-crear` `#EA6A25` (naranja) | `--formulario-crear-texto` `#172B36` (oscuro) |
| `lugar` | Lugares | `--formulario-lugar` `#1B9FB5` (cian) | `--formulario-lugar-texto` `#0E2A33` (oscuro) |
| `finalizar` | Finalizar una orden | `--formulario-finalizar` `#22633E` (verde) | `--formulario-finalizar-texto` `#FFFFFF` (blanco) |
| `cancelar` | Cancelar una orden | `--formulario-cancelar` `#A52A27` (rojo) | `--formulario-cancelar-texto` `#FFFFFF` (blanco) |
| `ajustes` | Usuarios y ajustes | `--formulario-ajustes` `#143D48` (azul oscuro) | `--formulario-ajustes-texto` `#FFFFFF` (blanco) |

Además de esas dos, cada familia tiene `-tinte` y `-fuerte` (por ejemplo `--formulario-crear-tinte` y `--formulario-crear-fuerte`).

**Cuidado con el contraste.** Sobre el naranja y sobre el cian el texto va **oscuro**; sobre el verde, el rojo y el azul
oscuro va **blanco**. No es un capricho: el blanco sobre naranja da 3.19:1 y sobre cian 3.15:1, y el mínimo para texto
es 4.5:1. Con el texto oscuro se llega a 4.59:1 sobre el naranja y 4.77:1 sobre el cian. Sobre el verde, el blanco da
7.19:1; sobre el rojo, 7.09:1; sobre el azul oscuro, 11.73:1. Los números verificados están en los comentarios de `index.css`.
Si se cambia un color, hay que volver a medir el contraste.

El componente es `components/EncabezadoFormulario.jsx` (la franja de color con ícono y título que va arriba de cada
formulario). Sus props:

| Prop | Qué es |
| --- | --- |
| `tipo` | `crear`, `lugar`, `finalizar`, `cancelar` o `ajustes`. Si viene otro valor, usa `crear`. |
| `icono` | Nombre del ícono (de `components/Icono.jsx`). |
| `titulo` | El título del formulario (se dibuja como `h2`). |
| `ayuda` | Texto corto debajo del título (opcional). Su `id` es el de `idTitulo` más `-ayuda`. |
| `etiqueta` | Cartelito a la derecha, por ejemplo "En edición" (opcional). |
| `accion` | Un nodo que se dibuja al extremo derecho, después de la etiqueta; sirve para el botón de cerrar (opcional). |
| `idTitulo` | El `id` del título. |

El componente que lo use tiene que importar `estilos-formularios.css`.

> **Advertencia: no saques el `tabIndex={-1}` del título.** Está ahí porque `useDialogo` le manda el foco al primer `<h2>`
> del pop-up cuando se abre. Sin el `tabIndex`, el foco se queda en la página de atrás.

> **Advertencia: cuidá los `id` de los títulos.** Cada formulario tiene un `aria-labelledby` que apunta al `id` de su
> título. Si se cambia el `id` en un lado y no en el otro, el formulario pierde su nombre accesible y **no falla ningún test**.

> **Advertencia sobre los íconos.** `Icono` hace `trazos[nombre]`: si el nombre no existe, devuelve `undefined` y
> dibuja un `<svg>` vacío. No hay error, ni aviso en la consola, ni falla el build: queda un hueco invisible.
> Al agregar un ícono, revisá que el nombre esté bien escrito.

### Elegir tocando
Las listas **cortas** de opciones fijas (tipo de trabajo, origen, prioridad, estado del lugar) se eligen con botones
grandes en vez de un `<select>`: se ven todas las opciones a la vez y se tocan con el dedo. Las listas **largas o que
cambian** (lugares, cuadrillas) **siguen siendo `<select>`**: no entrarían en la pantalla y las arma el backend.

El componente es `components/ElegirOpcion.jsx`. Sus props:

| Prop | Qué es |
| --- | --- |
| `nombre` | El `name` de los radios; también llega en el evento. |
| `leyenda` | El título del grupo (la `legend`). |
| `opciones` | La lista de opciones, con la forma de abajo. |
| `valor` | El valor elegido ahora. |
| `onCambiar` | Función que se llama al elegir. |
| `variante` | `tarjetas` (por defecto), `pastillas`, `prioridad` o `filas`. Si viene otra, usa `tarjetas`. |
| `color` | `crear` (por defecto), `lugar` o `finalizar`: el color de la opción elegida. |
| `error` | Mensaje de error; el componente lo dibuja él mismo (`id` `error-` más el `nombre`). |
| `idAyuda` | `id` del texto de ayuda, para `aria-describedby`. |
| `deshabilitado` | Desactiva todo el grupo. |
| `obligatorio` | Agrega el asterisco y `aria-required` al grupo. |

Las variantes:

| Variante | Para qué sirve |
| --- | --- |
| `tarjetas` | Con el ícono arriba. Para pocas opciones importantes (por ejemplo, el tipo de trabajo). |
| `pastillas` | Solo texto, chiquitas. Para opciones cortas. |
| `prioridad` | Con un puntito de color a la izquierda de cada opción. |
| `filas` | Una opción por renglón, con el ejemplo o la ayuda debajo. Pensada para el celular. |

Por abajo son **radios nativos**, así que las flechas del teclado y los lectores de pantalla andan solos. El radio se
esconde **recortándolo, nunca con `display: none`**: si se oculta con `display: none`, deja de poder recibir el foco y
se rompen las flechas y el lector de pantalla.

Cada opción tiene la forma `{ valor, etiqueta }` y puede traer también `icono`, `ayuda`, `ejemplo` y `color`
(lo que no trae, no se dibuja).

> **Advertencia: el nombre de la etiqueta tiene que ser `etiqueta`.** Si una lista usa otro nombre, hay que adaptarla al
> pasarla; si no, **las opciones salen en blanco y no da ningún error**. Pasó con `ROLES`, que usa `nombre`:
> `FormularioUsuario` la convierte con `ROLES.map(({ valor, nombre }) => ({ valor, etiqueta: nombre }))`.

`onCambiar` recibe un evento armado a mano, `{ target: { name, value } }`, para que sirvan los mismos manejadores que
ya existían en los formularios.

> **Advertencia más importante: los booleanos.** Cuando el valor de verdad es un booleano, la traducción entre el texto
> del botón y el booleano se hace **en el componente que lo usa**, y **nunca** se pasa el texto más adelante.
> El caso concreto es Finalizar: los botones guardan `'si'` o `'no'`, pero `armarFinalizacion` hace
> `Boolean(lugarFunciona)`, y en JavaScript **`Boolean('no')` da `true`**. Si se pasara el texto, el lugar quedaría
> marcado como funcionando justo cuando el capataz dijo que no. Por eso `PopUpFinalizar` guarda un booleano y solo
> lo traduce a `'si'` / `'no'` para mostrarlo. Hay un test llamado `SEGURIDAD: ...` en
> `frontend/tests/cierreOrden.test.js` que falla si alguien rompe esa traducción.

### Paso a paso en el celular
En pantallas de **hasta 760 px**, los formularios largos van de a una pregunta por pantalla, con una barra de avance y una
pantalla de "Revisar" antes de guardar. En la compu se ve todo junto.

El corte de 760 px está en `hooks/useEsCelular.js` y **tiene que coincidir** con el `@media (max-width: 760px)` de las
hojas de estilo (`App.css`, `estilos-formularios.css`, `estilos-cierre.css`). Si se cambia uno, hay que cambiar el otro.

Qué archivos lo hacen:
- `hooks/useEsCelular.js`: avisa si la pantalla es de celular y se actualiza si cambia (girar el celular, achicar la ventana).
- `utils/pasosOrden.js`: reparte los campos de la orden en pasos (tipo, lugar, prioridad, detalle y revisar). **No valida
  nada**: las reglas siguen estando en `validar()` de `FormularioOrden`.
- `components/PasosOrden.jsx`: dibuja los pasos y la navegación. No guarda datos ni envía: todo le llega de `FormularioOrden`.

Cuando se **edita** una orden, se abre directo en "Revisar".

> **Advertencia: botones sin acción.** La flecha de volver en el primer paso y la X cuando se está creando una orden no
> hacen nada, así que no se dibujan. En su lugar queda un espacio reservado, para que el título no se mueva.
> Es la misma regla de más arriba: no agregar botones sin una acción real.

> **Advertencia: el Enter.** En un formulario, apretar Enter dentro de un campo dispara el envío. Con pasos, eso enviaría
> antes de completar todo. En Finalizar se resuelve con la función `alEnviar` (en `PopUpFinalizar.jsx`), que envuelve el
> envío y avanza de paso si todavía falta alguno. Si se agrega paso a paso a otro formulario, **hay que hacer lo mismo**.

> **Advertencia: el foco.** Un efecto que mueve el foco a un campo tiene que usar `?.` (por ejemplo
> `document.getElementById(...)?.focus()`), porque en el celular ese campo puede no estar en pantalla, y `null.focus()`
> rompe la pantalla.

### Botones
- `.boton-primario`: acción principal (registrar o guardar cambios).
- `.boton-secundario`: cancelar o volver a cargar.
- `.boton-tabla`: editar un registro.
- `.boton-borrar`: borrar, manteniendo la confirmación existente.

Cada botón tiene texto. Los iconos son decorativos y están en `components/Icono.jsx`.
No agregar botones sin una acción real.

### Listado
Conservar HTML de tabla, encabezados de columna y nombre del lugar como encabezado de fila.
Los estados muestran “Funciona” o “Fuera de servicio”.
En pantallas pequeñas la tabla se desplaza horizontalmente dentro del panel y puede
recibir foco para usar el teclado. El resto de la página no debe desbordarse.

### Filtros de listados
Reutilizar `.bloque-filtros`, `.filtros-encabezado`, `.filtros` y los controles
`.campo`. Cada control tiene etiqueta visible e identificador propio con prefijo
`filtro-`, para diferenciarlo del formulario de alta/edición.

Los cambios filtran al instante la lista descargada, siguiendo la decisión del equipo
para Infraestructura. Mostrar “Mostrando X de Y”, una acción para limpiar los criterios
y un mensaje distinto cuando no hay coincidencias. En celular los campos van en una
columna; la tabla conserva su desplazamiento dentro del panel.

En OT, “Creada desde / hasta” usa la fecha de creación en Argentina, incluye ambos días
y permite un solo límite. Un rango invertido muestra un error bajo los controles.
Reutilizar las opciones de `utils/ordenesTrabajo.js` para no duplicar los enums.
El filtro “Estado” usa los estados que informa el backend, porque son configurables: no se escriben a mano.

### Estados de interfaz
- Cargando: texto e indicador visual.
- Sin registros: explicar cómo registrar el primer lugar.
- Error de carga: informar el fallo y permitir volver a cargar; no afirmar que la base está vacía.
- Guardado correcto: confirmación visible anunciada a tecnologías de asistencia.
- Foco: contorno visible para navegar por teclado.
- Movimiento reducido: respetar la preferencia del dispositivo.

### Línea de tiempo (Ficha histórica)
Lista ordenada (`ol.eventos-linea`) de lo más reciente a lo más antiguo, agrupada por día. Cada evento es una
tarjeta de color según el **tipo de trabajo** de su orden, con una hora, un título, una pastilla con el tipo
y los datos de la orden. Sobre la línea vertical hay un círculo blanco con ícono que dice **qué pasó**
(el color del estado nuevo solo se usa en los cambios de estado comunes). Todo lo que se dice con color
también está escrito. Los colores, los íconos y las reglas están en "Historial con colores", acá abajo.

Para elegir entre pocas vistas (Todos / Abiertos / Cerrados) se usa `.opciones-radio`: botones de opción
con etiqueta visible y área táctil de 44 px, dentro de un `fieldset` con `legend`.

### Historial con colores
La Ficha histórica se lee de un vistazo: **qué trabajo era** y **qué pasó**. Son dos cosas distintas y cada una
se marca de una manera, para que no se mezclen.

| Parte | Qué dice | Cómo se ve |
| --- | --- | --- |
| Fondo de la tarjeta + franja de 4 px a la izquierda | El **tipo de trabajo** de la orden | Color del tipo |
| Pastilla (ícono + nombre) en el encabezado | Lo mismo, en texto | Blanca, con borde y texto del color del tipo |
| Círculo blanco con ícono sobre la línea | **Qué pasó** en ese evento | Color del evento |

Por qué la pastilla: el color nunca va solo. Quien no distingue colores igual lee "Corte de pasto".

#### Colores por tipo de trabajo
Cada tipo tiene tres variables en `src/index.css` (`--tipo-<nombre>-fondo`, `--tipo-<nombre>-franja`,
`--tipo-<nombre>-texto`). Contraste calculado con la fórmula WCAG: el texto contra el fondo pasa 7:1 y la
franja contra el fondo pasa 3:1.

| Tipo | Variable | Fondo | Franja | Texto | Texto/fondo | Franja/fondo |
| --- | --- | --- | --- | --- | --- | --- |
| Corte de pasto | `--tipo-pasto-*` | `#EFF7E6` | `#4E8A1E` | `#2F5A10` | 7,38 | 3,84 |
| Poda | `--tipo-poda-*` | `#F6EEE6` | `#8A5A2B` | `#5C3A18` | 8,82 | 5,11 |
| Alumbrado | `--tipo-alumbrado-*` | `#FFF6DD` | `#A87C0C` | `#6B4A06` | 7,47 | 3,51 |
| Limpieza | `--tipo-limpieza-*` | `#EAF4FB` | `#378ADD` | `#0C447C` | 8,83 | 3,22 |
| Pintura | `--tipo-pintura-*` | `#F1F0FE` | `#7F77DD` | `#3C3489` | 9,11 | 3,34 |
| Bacheo | `--tipo-bacheo-*` | `#F2F2F2` | `#878787` | `#444444` | 8,70 | 3,21 |
| Otro (o desconocido) | `--tipo-otro-*` | `#F7F8F9` | `#7A8D96` | `#172B36` | 13,76 | 3,25 |

La franja de "Otro" era `#81949D`, pero sobre su fondo daba 2,97:1 y no llegaba al 3:1: se oscureció
apenas a `#7A8D96`, que a la vista es casi el mismo gris.

Un tipo que no está en la lista, o una orden sin tipo, se muestra como "Otro". El tipo de la pastilla
(nombre e ícono) sale de `TIPOS_TRABAJO`; la clase de color, de `CLASES_TIPO` en `utils/historia.js`.

#### Marca de lo que pasó
Círculo blanco de 28 px con ícono, centrado sobre la línea vertical. Lo decide `marcaDelEvento` en `utils/historia.js`.

| Evento | Ícono | Color |
| --- | --- | --- |
| `ORDEN_CREADA` | `agregar` | `--formulario-crear-fuerte` (naranja oscuro) |
| `CUADRILLA_ASIGNADA` y `CUADRILLA_REASIGNADA` | `cuadrilla` | `--formulario-ajustes` (azul oscuro) |
| Cambio de estado que finaliza la orden | `finalizar` | `--formulario-finalizar` (verde) |
| Cambio de estado que cancela la orden | `cerrar` | `--formulario-cancelar` (rojo) |
| Otro cambio de estado | `historia` | El color del estado nuevo (`estadoNuevoColor`); si no viene, cian de marca |

Reglas:
- El verde fuerte con ✓ es **solo** "Finalizada" y el rojo **solo** "Cancelada". Los fondos por tipo son muy
  claritos justamente para que nunca se confundan con ellos: ninguna tarjeta es verde fuerte ni roja.
- Cómo se decide cuál de las dos es: el evento trae `cierre` (el estado nuevo cierra la orden) y el nombre del
  estado, pero no un dato que diga "finalizada" o "cancelada". Se usa la misma regla que el resto de la app
  (`esCancelacion` y `esFinalizacion` de `utils/cierreOrden.js`): un estado de cierre cuyo nombre empieza con
  "cancel" es una cancelación; cualquier otro estado de cierre es una finalización.
- Riesgo conocido: si alguien renombra "Cancelada" a algo que no empiece con "cancel", el historial la
  mostraría como finalizada (con ✓ verde y los datos del cierre). Es el mismo riesgo que ya tienen los pop-ups.

#### Bloque del cierre
Solo el evento que **finaliza** la orden muestra un bloque (`dl.datos-cierre`) con celdas blancas, armadas por
`datosDelCierre`. Cada celda se muestra solo si el backend mandó el dato; si no viene ninguno, no hay bloque.

| Celda | Valor | Nota chica |
| --- | --- | --- |
| Lugar | "Funciona" o "Sigue fuera de servicio" | |
| Gasto | El monto gastado (un gasto de 0 se muestra como "$ 0") | Contra lo declarado: "Igual a lo declarado", "$ X más de lo declarado" o "$ X menos de lo declarado" (solo si hay monto declarado) |
| Trabajo | Lo que llevó el trabajo | "Esperó X para atenderse" |
| Espera | Solo si no viene el tiempo de trabajo: lo que esperó | |

Son 3 columnas, y 1 columna en 760 px o menos. Los otros eventos (cancelaciones, cambios de estado comunes)
siguen mostrando el texto de `cierreDelEvento`, igual que antes; la finalización con celdas no lo repite.
El texto "Orden cerrada" se mantiene en cualquier evento que cierra la orden.

#### Accesibilidad
- La marca lleva `aria-hidden="true"`: lo que pasó lo lee el lector de pantalla desde un texto
  `.solo-lectores` al principio del encabezado ("Orden creada,", "Cuadrilla asignada,", "Orden finalizada,",
  "Cambio de estado a En curso,"). Por qué: un círculo con ícono no se lee, el texto sí.
- `Icono` siempre pone `aria-hidden="true"`, también en la pastilla.

#### Pastilla del tipo de trabajo en toda la app
Para mostrar un **tipo de trabajo** en cualquier pantalla se usa `PastillaTipoTrabajo` (`<PastillaTipoTrabajo tipo={orden.tipo} />`),
nunca `.tipo-lugar`: esa cápsula gris es solo para tipos de lugar y roles de usuario. La pastilla lleva su propia clase
`.tipo-*`, así que trae su color en cualquier lado, y un tipo desconocido se ve como "Otro".

- Las filas se pintan **solo en Trabajos** (`.tabla-ordenes`): fondo del tipo, franja de 4 px a la izquierda y línea blanca
  entre filas. La fila elegida mantiene el fondo y se marca con 2 px azul oscuro arriba y abajo, más el texto "En edición".
  Mantenimiento, Asignación, Reasignación y Cuadrillas llevan solo la pastilla.
- Mis tareas: el fondo de la tarjeta es el del tipo, pero la franja de la izquierda sigue siendo la **prioridad**.
- Sobre una fila o tarjeta de color, las pastillas de estado y de prioridad van **blancas con borde fino** (conservan su
  color de texto y su punto), para que se lean igual sobre cualquier tipo.

#### Para agregar un tipo de trabajo nuevo
1. Sumarlo a `TIPOS_TRABAJO` en `utils/ordenesTrabajo.js` (valor, etiqueta e ícono).
2. Sumar su clase en `CLASES_TIPO` en `utils/historia.js`. Si falta, la tarjeta recibe la clase `tipo-otro` y se ve con los colores de "Otro", pero con el nombre del tipo nuevo.
3. Definir en `src/index.css` las tres variables `--tipo-<nombre>-fondo`, `-franja` y `-texto`, y medir el
   contraste (texto/fondo 7:1 o más, franja/fondo 3:1 o más).
4. Agregar la regla `.tipo-<nombre>` en `src/App.css`, junto a las otras.
5. Agregar el caso en `tests/historiaAspecto.test.js` (`CLASES_ESPERADAS`; el test que hoy cuenta 7 tipos pasa a contar uno más).

### Mapa
El mapa usa Leaflet con mosaicos de OpenStreetMap (RNF10): es la única dependencia nueva del Sprint 2.
Cada lugar se pinta según su orden abierta más urgente (RNF11). Son tonos propios del mapa, elegidos para
distinguirse entre sí; las etiquetas de texto de las tablas conservan sus colores.

| Prioridad | Color | Tamaño de la marca |
| --- | --- | --- |
| Baja | `#1B9FB5` (cian de marca) | chico |
| Media | `#E5B200` | |
| Alta | `#EA6A25` (naranja de marca) | |
| Urgente | `#C0262D` | grande |
| Sin trabajos abiertos | `#9AA9B0` | el más chico |

Una sola fuente: `PRIORIDADES` en `utils/ordenesTrabajo.js`; `COLORES_PRIORIDAD` se arma desde ahí.
Estos colores son solo para objetos gráficos, nunca para texto. El amarillo de Media sobre blanco no llega
a 3:1, por eso el puntito de prioridad (`.opcion-elegir__punto`) lleva un borde oscuro fino.

También se puede colorear por estado, con los colores que informa el backend ("Colorear por", en la leyenda).
La leyenda está sobre el mapa, abajo a la izquierda, y explica los colores.
Las marcas del mapa no se pueden recorrer con el teclado: la lista de lugares que acompaña al mapa tiene los
mismos datos escritos. Al pasar el mouse por un lugar (o al elegirlo en la lista) aparece una etiqueta oscura
con su nombre y cuántos trabajos abiertos tiene; los detalles se ven en la ficha del lugar, no en un globo.

### Navegación y pantalla Mapa (propuesta A "El mapa primero", 14/10/2026)
- **Barra superior** azul (`--lateral`): marca, secciones **Mapa · Trabajos · Cuadrillas · Más** y el botón
  **"+ Nuevo"** (naranja, siempre en el mismo lugar). La sección actual tiene fondo más claro, letra más gruesa
  y una raya celeste abajo. "Más" y "+ Nuevo" son listas desplegables (`MenuDesplegable`): se cierran al elegir,
  con Escape, al tocar afuera o al salir con Tab. El orden de la navegación está en `utils/navegacion.js`.
- **Buscador** en la barra ("Buscar un lugar, una calle o un trabajo…"): sin importar tildes ni mayúsculas; los
  resultados se agrupan en Lugares y Trabajos (hasta 5 de cada uno); "#12" busca la OT 12. Elegir cualquiera lleva
  al mapa con ese lugar elegido. Es un combobox accesible: flechas para recorrer, Enter para elegir, Escape para cerrar.
  La lógica está en `utils/buscador.js`.
- **Celular (≤ 760 px):** las secciones bajan a una barra fija abajo; arriba quedan la marca y "+ Nuevo", y el
  buscador en su propio renglón.
- **Pantalla Mapa** (inicio de FARO), sin márgenes ni pie de página, en tres columnas:
  1. **Lugares:** botoncitos para filtrar ("Con trabajos abiertos", Luminarias, Otros lugares, Calles;
     prendido = fondo oscuro y tilde ✓, con `aria-pressed`), "Más filtros" plegado (los filtros de órdenes) y una
     fila por lugar: icono del tipo, nombre, "tipo · N trabajos abiertos" y la prioridad más alta (color y palabra).
     La lista y el mapa muestran los mismos lugares.
  2. **Mapa** con la leyenda. Solo muestra **Estación General Paz y alrededores** (unos 6 x 6 km alrededor de la plaza,
     `ZONA_PUEBLO` en `utils/zona.js`): no deja arrastrarlo ni alejarlo fuera de esa zona. Los lugares sin ubicación
     o con coordenadas fuera del pueblo no se dibujan: la lista los nombra en un aviso con "Revisar en Infraestructura".
  3. **Ficha del lugar** (al elegir uno): tipo, nombre, estado y coordenadas; **"+ Nueva OT acá"** (naranja, a lo
     ancho: abre Trabajos con el lugar ya elegido y un aviso con "Volver al mapa"); trabajos abiertos en tarjetas;
     las últimas 3 novedades de su historia y "Ver toda la historia" (abre la Ficha histórica completa).
     Los trabajos pendientes sin cuadrilla muestran **"Asignar cuadrilla"** (borde punteado): al tocarlo aparece el
     desplegable con las cuadrillas que hacen ese trabajo, con las mismas reglas que la pantalla Cuadrillas.
- **Celular y tablet (hasta 1050 px)**, como en el lienzo: el mapa ocupa toda la pantalla; arriba, los botoncitos
  en una fila que se desliza de costado y "Ver como lista" (la lista con "Más filtros" a pantalla completa, con
  "Ver mapa" para volver); abajo a la izquierda, la leyenda chica (sin "Colorear por"). Al tocar un lugar sube una
  **tarjeta desde abajo** (tipo y estado, nombre, "2 trabajos abiertos · 1 urgente", "+ Nueva OT acá" y
  "Ver ficha e historia"), que abre la ficha completa encima del mapa; su "X" vuelve a la tarjeta.
  El ancho está en `hooks/usePantallaAngosta.js` y en el `@media` de `estilos-mapa-primero.css`: deben coincidir.

### Tarjeta de tarea (celular)
Cada tarea del capataz es una tarjeta (`li.tarjeta-tarea`) con un único botón principal de ancho completo y
56 px de alto: la acción que sigue ("Iniciar tarea" o "Finalizar tarea"). Las demás opciones quedan en
"Otras opciones". El borde izquierdo repite la prioridad con los colores del mapa; la prioridad siempre está
escrita. Cerrar una tarea abre su pop-up ("Finalizar" o "Cancelar"), igual que en Órdenes de trabajo. Los textos de los botones salen
del flujo de estados que informa el backend, no de nombres escritos en el código.

### Pop-ups de cierre (Finalizar y Cancelar)
`components/PopUpFinalizar.jsx` y `components/PopUpCancelar.jsx`, estilos en `estilos-cierre.css` (prefijo `.popup-cierre`).
Cada uno lleva su franja de color arriba (`EncabezadoFormulario`): verde para Finalizar y rojo para Cancelar.
En la compu, ventana en el medio (900 px Finalizar, 480 px Cancelar) con los botones abajo a la derecha; en Finalizar el cuerpo va en
dos columnas. En el celular, Finalizar ocupa toda la pantalla y va **de a un paso** (dos o tres: si el lugar está fuera de
servicio, primero se pregunta cómo quedó; después el gasto y la evidencia), y Cancelar es una hoja que sube desde abajo,
con los botones siempre a la vista. "Volver" a la izquierda; la acción a la derecha: "Finalizar la orden" en verde
(`--formulario-finalizar`) y "Cancelar la orden" en rojo (`--formulario-cancelar`). Antes de confirmar, Finalizar muestra el resumen
"Vas a cerrar: …". Foco al título al abrir, Tab da la vuelta
adentro, Escape cierra y devuelve el foco; no se cierra tocando afuera (`hooks/useDialogo.js`). Detalle en `CIERRE_DE_OT.md`.

### Gasto del día
`pages/PaginaGastoDiario.jsx` (y `components/GastoDiarioCapataz.jsx`), estilos en `estilos-gasto-diario.css`. Sin colores nuevos:
- **Las OT** van pintadas con el color de su tipo de trabajo (las variables `--tipo-*` de siempre, con el texto del tipo en su pastilla).
- **Los gastos extra** no llevan color de tipo: tienen **borde punteado** (`.gasto-fila-extra`), para distinguirlos de las OT de un vistazo.
- **"Llegó después del cierre"** es una pastilla **ámbar** con ícono de atención (`.gasto-marca-tardia`, los mismos tonos que `.popup-aviso`
  de `estilos-cierre.css`). Siempre lleva el texto: el color no es lo único que avisa.
- Los pop-ups (`PopUpGastoExtra`: franja naranja "crear"; `PopUpConfirmarGasto`: franja "ajustes" para cerrar el día y "cancelar" para borrar)
  usan los estilos de los pop-ups de cierre.

### Celular simple (12/12/2026)
Plan y decisiones en `diseno/celular-simple/PLAN.md`; prueba a mano en `diseno/celular-simple/PRUEBA_MANUAL.md`. La compu no cambia: todo va detrás de dos cortes.
- **Hasta 760 px** (`hooks/useEsCelular.js`, `@media (max-width: 760px)`): cabecera de 60 px (escudo + FARO, lupa, "+", avatar), Mis tareas compacta y Trabajos con tarjetas.
  "Marcar un lugar en el mapa" vive en el "+" (por eso "Agregar lugar" se oculta del mapa solo hasta 760 px; entre 761 y 1050 sigue en el mapa).
- **Hasta 1050 px** (`hooks/usePantallaAngosta.js`, `@media (max-width: 1050px)` de `estilos-mapa-primero.css`): lo que flota sobre el mapa
  (pestañas finas, "Filtros (n)", "Lista", leyenda plegada, zoom a la derecha) y el mapa del capataz ("Mis tareas / Todo el pueblo", "Tu próxima tarea").
- **Avatar**: círculo de 44 px con las iniciales (`inicialesDe`) en `#0E2A33` sobre `--marca-celeste` (contraste 7,2:1). El puntito de cambios sin enviar
  es naranja (`--marca-naranja`) con el número en `#172B36` (4,6:1); el de "para revisar" es rosado. Es un `MenuDesplegable` (ver abajo).
- **Pestañas del mapa** más finas, pero cada botón sigue en 44 px (no 40): es el mínimo de accesibilidad.
- **Número de tarea** (mapa del capataz y "Tu próxima tarea"): círculo **blanco** con borde del color de su prioridad y el número en `#172B36`. No va relleno
  de color porque con "urgente" (rojo) el número no llegaba a 4,5:1; así se lee siempre y la prioridad igual se ve en el borde (y está escrita en la tarjeta).
- **Leyenda plegada**: píldora "Qué es cada color" con cinco puntitos; se abre y se cierra con "Ocultar colores" y el navegador se acuerda (`localStorage` con `try/catch`,
  como el modo noche). En Luminarias, "Modo noche" va en la fila de "Filtros" y "Ver resumen".
- **Hoja de filtros** ("Filtros (n)"): un diálogo con `hooks/useDialogo.js` (foco adentro, Escape, devuelve el foco) con los botoncitos en varias filas, "Limpiar" y "Listo".
- **Tarjetas de Trabajos** (`TarjetaOrden.jsx`, `estilos-ordenes-celular.css`): una por orden, con fondo y franja del color de su tipo (`aspectoDelTipo`, variables `--tipo-*`;
  no `.tipo-lugar`), prioridad y estado siempre escritos. Reciben las mismas props que `TablaOrdenes`. Qué botón va afuera y qué va en "⋯" lo decide
  `accionesDeOrden(orden, estados)` en `utils/accionesOrden.js` (no en `ordenesTrabajo.js`, para no armar un ciclo de imports): principal = "Asignar cuadrilla" si espera
  cuadrilla o el primer "Pasar a …"; el resto en el menú y, al final y en rojo, la cancelación. Tiene test.
- **`MenuDesplegable`** suma cuatro cosas opcionales (sin ellas funciona igual): `etiqueta` (el `aria-label` del botón cuando es solo un ícono, ej. "Tu cuenta: Martín Gómez"),
  `encabezado` (texto no tocable arriba de las opciones: nombre, rol, cambios sin enviar), `refBoton` (ref de afuera para devolverle el foco al botón) y, en cada opción,
  `peligro` (la pinta en rojo, ej. "Cancelar").

## Referencias

Se adaptaron criterios, sin copiar la estética ni incorporar paquetes de estos sistemas:

- [GOV.UK: campos de texto y ayudas](https://design-system.service.gov.uk/components/text-input/)
- [GOV.UK: tablas](https://design-system.service.gov.uk/components/table/)
- [W3C WAI: etiquetas de formularios](https://www.w3.org/WAI/tutorials/forms/labels/)
- [W3C: contraste mínimo](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

Esta guía y las comprobaciones manuales no constituyen una certificación completa de accesibilidad.
