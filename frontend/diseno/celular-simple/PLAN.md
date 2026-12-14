# Plan: FARO más simple en el celular (A · Cabecera fina + mapa del capataz de C)

Rama: `feature/celular-simple` · **un solo PR contra `develop`**.
Diseño aprobado por Santino el 12/12/2026 (mockups en el chat; propuestas en `claude/propuestas-celular.md`).
Copia de este plan en el repo: `frontend/diseno/celular-simple/PLAN.md` (paso 0).

## 1. Qué se quiere lograr
El intendente dijo que **en el celular la pantalla está muy cargada** y que tiene que ser **más intuitiva**. Hoy el mapa
libre es un tercio de la pantalla, la primera tarea del capataz queda casi 2 pantallas abajo y en Trabajos la lista
empieza debajo del formulario de Nueva OT (que está siempre abierto) y es una tabla que se desliza de costado.

| Pantalla | Qué cambia en el celular |
|---|---|
| Cabecera (todas) | De ~215 px a **60 px**: escudo + "FARO", lupa, "+" naranja (encargado y mesa), **avatar con iniciales** (menú: nombre, rol, cambios sin enviar, Ayuda, Cerrar sesión) |
| Mapa (encargado) | Pestañas finas; "Filtros (n)" y "Lista"; leyenda plegada ("Qué es cada color"); "Agregar lugar" pasa al "+" ("Marcar un lugar en el mapa") |
| Mapa (capataz) | Arriba "**Mis tareas** / Todo el pueblo". En Mis tareas: solo sus tareas, numeradas; abajo "**Tu próxima tarea** · 1 de 3" con "Ver tarea" y el botón de la acción; aviso "Sin señal · N guardados en el celular". En Todo el pueblo: Luminarias, Calles, Filtros, Lista |
| Mis tareas | Título + "Cuadrilla Verde · 3 tareas · al día 10:42" + ⟳; copia sin señal en **un renglón**; las tareas arriba, con "Ver en el mapa · Ficha · ⋯" |
| Trabajos | "Trabajos" + "**Nueva orden**" (el formulario se abre al tocarlo); buscador; **pastillas** Estado / Prioridad / Tipo / Más filtros; **una tarjeta por orden** pintada con su tipo; ⋯ con el resto |

## 2. Qué NO cambia (muy importante)
- **La compu queda igual.** Todo va detrás de los cortes que ya existen:
  - **760 px** (`hooks/useEsCelular.js`, `@media (max-width: 760px)` de `estilos-navegacion.css` y `App.css`): cabecera,
    avatar, lupa, "Marcar un lugar en el mapa" en el "+", Mis tareas y Trabajos.
  - **1050 px** (`hooks/usePantallaAngosta.js`, `@media (max-width: 1050px)` de `estilos-mapa-primero.css`): lo que
    flota sobre el mapa (pestañas finas, Filtros, Lista, leyenda plegada) y el mapa del capataz.
  - Entre 761 y 1050 px (tablet) la cabecera sigue como hoy, así que el botón "Agregar lugar" **se queda en el mapa**
    (se saca solo hasta 760 px, porque ahí está en el "+").
- **La lógica no se toca**: envío, cola sin señal (`offline/`), cambios de estado, `PopUpFinalizar`/`PopUpCancelar`,
  permisos, filtros (salvo el agregado de "Abiertas", decisión 6). **No hay cambios en el backend.**
- No se pierde ninguna función: solo se reubica (tabla del punto 7).
- Identidad: azul petróleo `--lateral` en la cabecera, naranja `--marca-naranja` en las acciones, colores de prioridad
  (`COLORES_PRIORIDAD`), colores por tipo de trabajo (#82: `aspectoDelTipo`, `PastillaTipoTrabajo`; **no** usar
  `.tipo-lugar`), colores de formulario (#80; Finalizar en verde `--formulario-finalizar`).
- Accesibilidad (`GUIA_ESTILOS.md`): botones de 44 px como mínimo, contraste ≥ 4.5:1, foco visible, menús con
  `MenuDesplegable` (Escape, flechas, cerrar al salir), hojas con `hooks/useDialogo.js`, nada que dependa solo del color.

## 3. Decisiones tomadas (se pueden cambiar antes de arrancar)
1. **Avatar = `MenuDesplegable`.** Se le suma a `MenuDesplegable` una prop opcional `encabezado` (contenido no tocable
   arriba de las opciones: nombre, rol y "N cambios sin enviar") y `etiqueta` (el `aria-label` del botón:
   "Tu cuenta: Martín Gómez"). Opciones: `ayuda` → "Ayuda de esta pantalla", `salir` → "Cerrar sesión". El puntito
   naranja del avatar muestra el número de `useColaCambios` (lo que hoy es `contador-cola`).
2. **Ayuda controlada desde afuera.** `BotonAyuda.jsx` exporta `HojaAyuda` y acepta `abierta`/`onCerrar` opcionales;
   en el celular `App.jsx` tiene el estado `ayudaAbierta` y el avatar la abre. En la compu el "?" sigue igual.
3. **"+" con "Marcar un lugar en el mapa"** solo hasta 760 px y solo si `puedeAgregarLugar(usuario)`. Lleva al mapa
   con `params.agregar` (+ `vez`); `PaginaMapa` llama a `empezarAgregar()` una sola vez cuando termina de cargar
   (con un `useRef` de guarda, por el doble efecto de React en desarrollo). "Nueva orden de trabajo" en el celular
   lleva a Trabajos con `params.nueva` (abre el formulario, decisión 7).
4. **Mapa del capataz:** se usa `tareasDeCuadrilla(ordenes, estados, usuario.cuadrillaId)` de `utils/tareas.js`
   (la misma que Mis tareas: ya viene ordenada, primero las urgentes). "Tu próxima tarea" recorre esa lista con ‹ ›.
   Arranca en "Mis tareas" solo para el capataz; el encargado ve el mapa de siempre.
5. **Los botones de la tarjeta "Tu próxima tarea" no cambian estados desde el mapa.** "Ver tarea" y el botón de la
   acción llevan a Mis tareas con `params.ordenId` (y `params.accion` = id del estado destino). Mis tareas, cuando
   carga, busca esa tarea, la muestra arriba y, si viene `accion` y coincide con `accionesDeTarea(...).principal`,
   **llama a la misma función que el botón de la tarjeta** (Finalizar abre `PopUpFinalizar`; Iniciar hace lo que
   hace hoy). Así la cola sin señal y los pop-ups siguen en un solo lugar. Guarda con `useRef` para que no se haga
   dos veces. Textos de los botones: los de `textoAccion` ("Iniciar tarea" / "Finalizar tarea"); en los mockups
   decía "Empezar" y "Finalizar", pero se mantienen los textos actuales.
6. **Pastilla "Estado" con "Abiertas".** En el celular, la pastilla Estado ofrece "Todos", **"Abiertas"** (todas las
   que no son de cierre) y cada estado. "Abiertas" se guarda como `estadoId: 'abiertas'` y `filtrarOrdenes` lo
   entiende. El desplegable de la compu **no** la muestra (queda igual). Arranca en "Todos" (como hoy).
7. **Trabajos: formulario plegado en el celular.** `FormularioOrden` se dibuja solo si: es la compu, **o** se tocó
   "Nueva orden", **o** viene `params.nueva`, `params.desde === 'mapa'`, `params.tipo`, `params.programar` o
   `params.tramo`, **o** hay una OT en edición. Al guardar o cancelar se pliega y se vuelve a la lista con el mensaje.
   "Ver programaciones" en el celular queda en **Más → Mantenimiento periódico** (es la misma pantalla) y dentro del
   formulario (`onVerProgramaciones`, ya existe).
8. **Trabajos: tarjetas en vez de tabla hasta 760 px.** `TarjetaOrden.jsx` (NUEVO) recibe **las mismas props que
   `TablaOrdenes`**, así `PaginaOrdenes` elige una u otra con `useEsCelular()` sin tocar sus funciones. Botón
   principal: si `esperaCuadrilla(orden, estados)` → "Asignar cuadrilla" (lleva a Cuadrillas); si no, el primer
   destino de `accionesDeTarea` ("Pasar a …"). ⋯: Editar, Comentarios y fotos, Ficha del lugar, Ver en el mapa, los
   otros "Pasar a …" y, último y en rojo, el estado de cancelación (abre `PopUpCancelar` como hoy). Una OT sin enviar
   (`sinEnviar`) muestra "Nueva · Sin enviar" y sin acciones (igual que la tabla).
9. **Mis tareas:** en el celular el panel "Tu cuadrilla" se esconde **solo para el capataz** (su cuadrilla va en el
   subtítulo); el encargado que entra a Mis tareas sigue con su selector. "Ver en el mapa" (nuevo, solo navegación)
   va en `TarjetaTarea`, visible solo hasta 760 px. El botón "Finalizar tarea" se pinta verde hasta 760 px.
10. **Leyenda plegada:** píldora "Qué es cada color" (5 puntitos) → al tocarla se abre la leyenda que hoy existe (en la
    pestaña Luminarias: "Mostrar en el mapa" con sus casillas, nuevas/viejas y el texto). Arranca **plegada**; se
    recuerda abierta/cerrada en el navegador como el modo noche (`try/catch` con `localStorage`).
11. **Filtros del mapa:** botón "Filtros (n)" (n = botoncitos prendidos) → hoja chica con `BotoncitosLugares` en
    varias filas (ya no se cortan). Solo en "Todo el pueblo", como hoy.
12. **Zoom + / −:** se queda, pero a la derecha, debajo de "Lista" (ajustar los `top` de `.leaflet-top` que hoy están
    en `estilos-mapa-primero.css` y `estilos-luminarias.css`).

## 4. Antes de arrancar (paso 0)
- **#84 (íconos de OT → develop) y #85 (gasto del día) tienen que estar unidos a develop.** Al 12/12 15:15 están
  abiertos (`pr/84` = `d7581d2`, `pr/85` = `d6383cc`; develop = `87c6017`). Tocan `PaginaMapa.jsx`, `MapaLugares.jsx`,
  `PaginaOrdenes.jsx`, `navegacion.js`, `permisos.js`, `ayuda.js`, `App.jsx`. Si esta rama sale antes, va a chocar.
  *(Hecho: develop = `28bfe09`, con los merges de #84 y #85.)*
- Ojo con #85: agrega **"Gasto del día" en Más** (bien: el capataz pasa a tener Más) y un acceso al gasto de hoy
  **en el mapa de la compu** (`AccesoGastoDeHoy`, solo con `!angosta`): no aparece en el celular, no hay que moverlo.
```
git checkout develop
git pull origin develop
git log --oneline -3          # tiene que aparecer el merge de #85 (y adentro, #84)
git checkout -b feature/celular-simple
cd frontend
npm ci
npm test                      # anotar cuántos pasan (línea de base; formatearValorCampo ya fallaba en #80)
```
Copiar este plan a `frontend/diseno/celular-simple/PLAN.md` y commitear: `Agrega el plan del celular más simple`.

## 5. Pasos (un paso = un commit)
Después de cada paso, **dentro de `frontend`**: `npm test`, `npm run lint`, `npm run build`, y mirar la pantalla en
**1440 px** (no cambió nada) y en **390 px** (encargado y capataz).

| Paso | Qué | Capas | Commit sugerido |
|---|---|---|---|
| 0 | Plan en el repo | docs | `Agrega el plan del celular más simple` |
| 1 | Reglas nuevas (sin pantalla) + tests | reglas, tests | `Agrega las reglas del celular más simple` |
| 2 | Cabecera fina con lupa, "+" y avatar | página principal, componentes, estilos | `Achica la cabecera del celular y pasa la cuenta y la ayuda al avatar` |
| 3 | Mapa: pestañas finas, Filtros, Lista, leyenda plegada, agregar desde el "+" | página, componente, estilos | `Deja más mapa a la vista en el celular` |
| 4 | Mapa del capataz: Mis tareas numeradas y "Tu próxima tarea" | página, componentes, hook, estilos | `Muestra las tareas del capataz en el mapa con la próxima abajo` |
| 5 | Mis tareas compacta | página, componente, estilos | `Sube las tareas del capataz al principio de la pantalla` |
| 6 | Trabajos: formulario plegado y encabezado corto | página, estilos | `Abre la orden nueva con un botón en el celular` |
| 7 | Trabajos: tarjetas y pastillas de filtro | componentes, página, reglas, estilos, tests | `Muestra los trabajos como tarjetas en el celular` |
| 8 | Ayuda, guía y prueba manual | reglas (textos), docs | `Documenta el celular más simple` |

### Paso 1 · Reglas nuevas (funciones puras, con tests)
- **Reglas** `frontend/src/utils/usuarios.js` (EXISTENTE): `inicialesDe(usuario)` → "MG" (nombre + apellido; si falta
  algo, una letra; nunca vacío: "?"). Test en `frontend/tests/usuarios.test.js` (EXISTENTE).
- **Reglas** `frontend/src/utils/navegacion.js` (EXISTENTE):
  - `AGREGAR_EN_MAPA = { clave: 'agregar-lugar', titulo: 'Marcar un lugar en el mapa', icono: 'lugar' }`.
  - `opcionesNuevo(nuevas, { esCelular, puedeAgregar })` → en el celular y con permiso, agrega `AGREGAR_EN_MAPA`
    después de "Nueva orden de trabajo".
  - `destinoDeNuevo(clave, vez)` → `['mapa', { agregar: true, vez }]` para `agregar-lugar`;
    `['ordenes', { nueva: vez }]` para `ordenes`; `[clave, {}]` para el resto.
  - Tests en `frontend/tests/navegacion.test.js` (EXISTENTE).
- **Reglas** `frontend/src/utils/tareas.js` (EXISTENTE):
  - `resumenMisTareas({ cuadrilla, cantidad, hora })` → "Cuadrilla Verde · 3 tareas · al día 10:42" (1 tarea en
    singular; sin hora, sin "al día"; sin cuadrilla, "Sin cuadrilla asignada").
  - `tareaEnPosicion(tareas, indice)` → `{ tarea, numero, total }` dando la vuelta con ‹ ›.
  - `accionPedida(orden, estados, estadoIdPedido)` → el estado destino si coincide con la acción principal, si no
    `null` (para el paso 4/5, decisión 5).
  - `numerosPorLugar(tareas)` → `Map(lugarId → número)` (1, 2, 3…; si un lugar tiene dos tareas, el número de la más
    urgente).
  - Tests en `frontend/tests/tareas.test.js` (EXISTENTE).
- **Reglas** `frontend/src/utils/filtrosOrdenes.js` (EXISTENTE): `filtrarOrdenes` entiende `estadoId: 'abiertas'`
  (necesita saber qué estados cierran: recibir `estados` como tercer parámetro **opcional**, sin cambiar las llamadas
  que ya existen); `textoPastilla(nombreFiltro, valor, opciones)` → "Estado" si está vacío, si no el nombre elegido
  ("Abiertas", "Alta"…). Tests en `frontend/tests/filtrosOrdenes.test.js` (EXISTENTE).

### Paso 2 · Cabecera fina (hasta 760 px)
- **Componente** `frontend/src/components/MenuDesplegable.jsx` (EXISTENTE): props opcionales `encabezado` y
  `etiqueta` (decisión 1). Sin ellas funciona igual que hoy.
- **Componente** `frontend/src/components/BotonAyuda.jsx` (EXISTENTE): exportar `HojaAyuda`; aceptar
  `abierta`/`onCerrar` (decisión 2).
- **Componente** `frontend/src/components/BarraUsuario.jsx` (EXISTENTE): con `useEsCelular()`, en el celular dibuja
  el **avatar** (`MenuDesplegable` con `encabezado`, `inicialesDe`, puntito de `useColaCambios`) en vez de nombre +
  "Cerrar sesión". Recibe `onAyuda` desde `App.jsx`.
- **Componente** `frontend/src/components/Buscador.jsx` (EXISTENTE): prop opcional `enfocarAlAbrir` (autoFocus) y
  `onCerrar` (botón "×" de 44 px, solo en el celular).
- **Página principal** `frontend/src/App.jsx` (EXISTENTE):
  - `const esCelular = useEsCelular()`; estados `buscando` y `ayudaAbierta`.
  - En el celular: lupa (`boton-lupa`, `aria-label="Buscar un lugar, una calle o un trabajo"`) que muestra el
    `Buscador` en lugar de la fila de la cabecera; al elegir un lugar o tocar "×" se cierra.
  - "+ Nuevo" en el celular: botón cuadrado de 44 px solo con el "+" (`aria-label="Nuevo"`), opciones con
    `opcionesNuevo(...)` y destino con `destinoDeNuevo(...)`.
  - El "?" no se muestra en el celular (está en el avatar); `HojaAyuda` se abre con `ayudaAbierta`.
  - "Estación General Paz" no se muestra en el celular (sigue en el `aria-label` de la marca).
- **Estilos** `frontend/src/estilos-navegacion.css` (EXISTENTE), dentro de `@media (max-width: 760px)`: cabecera de
  60 px en una fila (`flex-wrap: nowrap`), escudo de 36 px, `.marca-lugar` oculto, `.buscador` oculto salvo con
  `.barra-superior.buscando`, avatar de 44 px (fondo `--marca-celeste`, texto `#0E2A33`: contraste ≥ 4.5:1, medirlo),
  puntito naranja con texto `#172B36`.

### Paso 3 · Mapa: más mapa a la vista (overlays hasta 1050 px; "Agregar lugar" hasta 760 px)
- **Página** `frontend/src/pages/PaginaMapa.jsx` (EXISTENTE):
  - `params.agregar` → `empezarAgregar()` una vez, cuando termina de cargar (decisión 3).
  - Botón "Filtros (n)" que abre una hoja chica con `BotoncitosLugares` (decisión 11); "Ver como lista" pasa a
    "Lista" (en Luminarias sigue "Ver resumen").
  - Leyenda plegada (decisión 10): estado `leyendaAbierta` + píldora; el contenido de la leyenda no cambia.
  - Ocultar `.boton-agregar-lugar` hasta 760 px (sigue entre 761 y 1050).
  - **No tocar** las capas de íconos de #84 ni `AccesoGastoDeHoy` de #85.
- **Componente** `frontend/src/components/BotoncitosLugares.jsx` (EXISTENTE): sin cambios de lógica; solo la clase
  para que dentro de la hoja vaya en varias filas.
- **Estilos** `frontend/src/estilos-mapa-primero.css`, `frontend/src/estilos-luminarias.css`,
  `frontend/src/estilos-calles.css` (EXISTENTES): pestañas de 40 px; fila "Filtros · Lista"; zoom a la derecha
  (decisión 12); píldora de la leyenda; revisar los `top` de `.leaflet-top`, `.aviso-mapa`, `.botoncitos-sobre-mapa`
  y de lo propio de Luminarias y Calles (`pantalla-mapa-sin-botoncitos`, `PanelCalles`).

### Paso 4 · Mapa del capataz (hasta 1050 px, solo capataz)
- **Hook** `frontend/src/hooks/useHayInternet.js` (NUEVO): `navigator.onLine` + eventos `online`/`offline` (el mismo
  patrón que `FormularioOrden.jsx` líneas ~86–100).
- **Componente** `frontend/src/components/TarjetaProximaTarea.jsx` (NUEVO): número (círculo del color de la prioridad,
  texto `#172B36`), "Tu próxima tarea · 1 de 3", ‹ ›, nombre del lugar, `PastillaTipoTrabajo` + prioridad (con texto,
  no solo color), "Ver tarea" y el botón de la acción (decisión 5; verde si cierra, naranja si inicia). Botones de
  ≥ 48 px.
- **Componente** `frontend/src/components/MapaLugares.jsx` (EXISTENTE): prop opcional `numeros` (`Map` de
  `numerosPorLugar`): si viene, la marca del lugar muestra su número. **Cuidado con la capa de íconos de #84**: con
  `numeros`, los íconos de OT de esos lugares pueden quedar (no se tocan sus reglas). Sin la prop, todo igual.
- **Página** `frontend/src/pages/PaginaMapa.jsx` (EXISTENTE): si es capataz y la pantalla es angosta, segmento
  "Mis tareas / Todo el pueblo" (estado `vistaCapataz`, arranca en `mis`). En `mis`: los resúmenes se filtran a los
  lugares de `tareasDeCuadrilla`, se pasan `numeros`, se esconden pestañas/Filtros/Lista y se muestra
  `TarjetaProximaTarea` (no se muestra con la tarjeta de un lugar abierta). Aviso "Sin señal · N guardados en el
  celular" con `useHayInternet` + `useColaCambios(usuario).pendientes` (si hay red y 0 pendientes, no se muestra).
  En `todo`: Luminarias y Calles como pastillas + Filtros + Lista (los mismos controles del paso 3).
  Sin tareas: tarjeta "No tenés tareas abiertas" con "Ver todo el pueblo".
- **Página** `frontend/src/pages/PaginaMisTareas.jsx` (EXISTENTE): `params.ordenId` → al cargar, llevar esa tarjeta a
  la vista (`scrollIntoView` + foco en su título); `params.accion` → `accionPedida(...)` y, si coincide, la **misma
  función que el botón** (guarda con `useRef`).
- **Estilos** `frontend/src/estilos-mapa-primero.css` (EXISTENTE).

### Paso 5 · Mis tareas compacta (hasta 760 px)
- **Página** `frontend/src/pages/PaginaMisTareas.jsx` (EXISTENTE):
  - Encabezado: "Mis tareas" + `resumenMisTareas(...)` (con la hora de `cargadasA`) + botón ⟳ (`aria-label="Actualizar
    tareas"`, llama a `actualizar`). Sobretítulo y párrafo ocultos en el celular.
  - Copia sin señal en un renglón: ícono + "Copia sin señal: hoy 08:15" (o "Sin copia guardada") + "Actualizar"/
    "Guardar" (`guardarConsulta`) + ⋮ (`MenuDesplegable`: "Ver copia guardada" → `/sin-conexion.html`, "Borrar copia
    guardada" → `eliminarConsulta`, "¿Para qué sirve?" → muestra el párrafo de hoy en un `<details>` o en la ayuda).
    Mismos `disabled` que hoy.
  - Panel "Tu cuadrilla" oculto para el capataz en el celular (decisión 9); mensajes de error de cuadrilla, sin señal
    y `AvisoCambiosPendientes` **se quedan**.
- **Componente** `frontend/src/components/TarjetaTarea.jsx` (EXISTENTE): prop `onVerEnMapa`; fila "Ver en el mapa ·
  Ficha · ⋯" (⋯ muestra/oculta lo que hoy está en "Otras acciones" y "Comentarios", sin cambiar esos bloques);
  "Ver en el mapa" solo hasta 760 px.
- **Estilos** `frontend/src/estilos-mis-tareas.css` (EXISTENTE): botón principal 56 px; "Finalizar tarea" verde
  (`--formulario-finalizar`, texto blanco) solo hasta 760 px.

### Paso 6 · Trabajos: formulario plegado (hasta 760 px)
- **Página** `frontend/src/pages/PaginaOrdenes.jsx` (EXISTENTE): estado `formularioAbierto` y regla de la decisión 7;
  título "Trabajos" + botón naranja "Nueva orden" (44 px) en el celular; sobretítulo, párrafo y "Ver programaciones"
  ocultos en el celular. Al `onGuardado`/`onCancelar`, plegar y llevar el foco al título de la lista.
- **Estilos** `frontend/src/App.css` (EXISTENTE), `@media (max-width: 760px)`.

### Paso 7 · Trabajos: tarjetas y pastillas (hasta 760 px)
- **Componente** `frontend/src/components/TarjetaOrden.jsx` (NUEVO, decisión 8): lista `<ul>` de tarjetas; cada una con
  fondo y franja del tipo (`aspectoDelTipo(orden.tipo).clase` → variables `--tipo-*`), descripción, lugar y
  "OT #N", prioridad (`prioridad-*` con texto), estado, `PastillaTipoTrabajo`, cuadrilla, fecha y `textoGastoDeLaOrden`;
  botón principal + ⋯ (`MenuDesplegable`). Mismo estado vacío y "sin coincidencias" que `TablaOrdenes`.
- **Componente** `frontend/src/components/FiltrosOrdenes.jsx` (EXISTENTE): con `useEsCelular()`, buscador + pastillas
  Estado / Prioridad / Tipo (`MenuDesplegable`, con "Todos" y, en Estado, "Abiertas") + "Más filtros" (el plegable
  que ya existe, con Origen, fechas y Lugar). En la compu, igual que hoy.
- **Página** `frontend/src/pages/PaginaOrdenes.jsx` (EXISTENTE): `esCelular ? <TarjetaOrden …/> : <TablaOrdenes …/>`
  con las mismas props; pasar `estados` a `filtrarOrdenes` (para "Abiertas"); `onVerFicha`/`onVerEnMapa`/
  `onAsignar` con `onNavegar`.
- **Estilos** `frontend/src/estilos-ordenes-celular.css` (NUEVO, importado por `PaginaOrdenes.jsx`).
- **Tests**: las reglas ya se probaron en el paso 1; si hace falta una regla nueva para el menú ⋯ (qué opciones y en
  qué orden), ponerla en `utils/ordenesTrabajo.js` con su test.

### Paso 8 · Ayuda y documentación
- **Reglas (textos)** `frontend/src/utils/ayuda.js` (EXISTENTE): en el celular, "Cerrar sesión y Ayuda están en tu
  círculo con iniciales, arriba a la derecha"; mapa: "Filtros", "Lista", "Qué es cada color", "Marcar un lugar en el
  mapa" desde el "+"; capataz: "Mis tareas / Todo el pueblo" y "Tu próxima tarea"; Trabajos: "Nueva orden" y las
  pastillas. Revisar `frontend/tests/ayuda.test.js` (busca textos como "Ver como lista" y "Agregar lugar").
- **Docs**: `frontend/GUIA_ESTILOS.md` (EXISTENTE) sección "Celular simple" (cortes 760/1050, avatar, leyenda
  plegada, tarjetas de Trabajos); `frontend/diseno/celular-simple/PRUEBA_MANUAL.md` (NUEVO, la lista del punto 6);
  manual de usuario (#60) si tiene capturas del celular.

## 6. Cómo probar a mano (al final)
1. **1440 px**, encargado y capataz: todo igual que antes (cabecera, mapa, Mis tareas, Trabajos con tabla).
2. **390 px, encargado:** cabecera de 60 px; lupa → buscar "plaza" → elegir → va al mapa y se cierra el buscador.
   Avatar → nombre, rol, Ayuda (se abre la hoja), Cerrar sesión. "+" → "Marcar un lugar en el mapa" → el mapa queda
   listo para tocar. Filtros, Lista, leyenda plegada en las tres pestañas (en Luminarias, las casillas siguen filtrando).
3. **390 px, capataz:** el mapa arranca en "Mis tareas" con los números; ‹ › recorre las tareas; "Finalizar tarea" abre
   el pop-up verde de Mis tareas con esa OT; "Iniciar tarea" la pasa a En curso **una sola vez**. "Todo el pueblo"
   muestra Luminarias/Calles/Filtros/Lista.
4. **Sin señal** (F12 → Red → Sin conexión): aviso "Sin señal · N guardados"; finalizar desde la tarjeta del mapa →
   queda en el cuaderno como siempre; al volver la red se manda.
5. **Mis tareas 390 px:** la primera tarea se ve sin deslizar; ⟳ actualiza; copia: Guardar/Actualizar, Ver, Borrar.
6. **Trabajos 390 px:** la lista se ve primero; "Nueva orden" abre el paso a paso y al crear vuelve a la lista;
   "+ Nueva OT acá" desde el mapa abre el formulario directo; Editar desde ⋯ abre el formulario en "Revisar";
   pastillas (Abiertas, Alta, Poda) y Más filtros; "Asignar cuadrilla" lleva a Cuadrillas; Cancelar abre el pop-up rojo.
7. **761–1050 px (tablet):** cabecera como hoy, mapa compacto, "Agregar lugar" sigue en el mapa.
8. Teclado (Tab, Escape, flechas en los menús) y contraste del avatar y del puntito.
9. Después del deploy: si no aparece lo nuevo, es el service worker ("Actualizar" o Anular registro).

## 7. Dónde queda cada función (no se pierde ninguna)
| Función | Celular hoy | Celular nuevo | Toques |
|---|---|---|---|
| Buscar | Renglón propio | Lupa en la cabecera | 1 + escribir |
| Pestañas del mapa | A la vista | A la vista, más finas (capataz: dentro de "Todo el pueblo") | 1 (capataz 2) |
| Filtros del mapa | Fila cortada | "Filtros (n)" | 2 |
| Agregar lugar | Botón en el mapa | "+" → "Marcar un lugar en el mapa" (tablet: sigue en el mapa) | 2 |
| Ver como lista | Botón | "Lista" | 1 |
| Leyenda | Siempre abierta | Píldora "Qué es cada color" | 1 |
| Nuevo | "+ Nuevo" | "+" | 1 |
| Ayuda | "?" | Avatar → Ayuda | 2 |
| Usuario / Cerrar sesión | A la vista | Avatar | 1 / 2 |
| Cambios sin enviar | Contador en la cabecera | Puntito del avatar + menú (+ aviso en el mapa del capataz) | 0 / 1 |
| Gasto del día (#85) | Más | Más | 2 |
| Copia sin señal (Mis tareas) | Panel con 3 botones | Renglón + ⋮ | 1 / 2 |
| Ver programaciones (Trabajos) | Botón | Más → Mantenimiento periódico, y en el formulario | 2 |
| Columnas de la tabla de Trabajos | Tabla deslizable | Tarjeta (todo a la vista) | 0 |
| Editar / Comentarios / Cancelar (Trabajos) | Botones en la fila | ⋯ | 2 |

## 8. Riesgos
- **#84 y #85 sin unir**: este plan los da por unidos (paso 0). Si no, frenar.
- `PaginaMapa.jsx` es largo (~650 líneas, más #84/#85): **mover JSX, no lógica**. Si un cambio obliga a tocar
  `empezarAgregar`, la carga de datos o los tramos, frenar y revisar.
- El doble efecto de React en desarrollo (`StrictMode`) puede ejecutar dos veces `params.agregar` o `params.accion`:
  usar la guarda con `useRef`.
- Las pruebas con Playwright y los tests que buscan "Cerrar sesión", "Ver como lista" o "Agregar lugar" en 390 px van
  a fallar: actualizarlos (en el celular "Cerrar sesión" está dentro del avatar).
- Tablet (761–1050): cabecera vieja + mapa nuevo. Mirarlo con cuidado.

## Estado
- 12/12/2026: diseño elegido (A + capataz de C, con Mis tareas y Trabajos tal cual los mockups; un solo PR).
- 12/12/2026: #84 y #85 unidos a develop (`28bfe09`). Se crea `feature/celular-simple` (paso 0).
- 12/12/2026: se programaron los pasos 0 a 8 (reglas, cabecera, mapa, mapa del capataz, Mis tareas, Trabajos, ayuda y documentación). Diferencias con el plan:
  las pestañas del mapa quedaron con **44 px** (no 40) por accesibilidad; el **número de tarea** es un círculo blanco con borde del color de la prioridad (no relleno de color),
  por contraste; "Todo el pueblo" del capataz es **el mapa de siempre** (pestañas, Filtros, Lista) debajo del segmento; "Modo noche" va en la **fila de controles** de Luminarias;
  la orden nueva tiene un botón **"Cerrar"** para plegar el formulario sin guardar; `accionesDeOrden` está en `utils/accionesOrden.js` (no en `ordenesTrabajo.js`) para evitar un ciclo de imports.
