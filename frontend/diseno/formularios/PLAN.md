# Plan: formularios nuevos de FARO (D + A en la compu, D + B en el celular)

Rama: `feature/formularios-nuevos` · desde `develop` al día (al 08/12/2026: `d1931aa`, merge del #78).
Diseño aprobado por Santino el 08/12/2026. Lienzo: https://claude.ai/artifact/JMTWXjgkDpQ3JZheMtj3BC (página "Recomendadas").

## 1. Qué se quiere lograr

Hoy los formularios son todos iguales: un título, desplegables (`<select>`) y un botón naranja. Cuesta saber en qué
formulario estás y aburre. El intendente además pidió que sea **más intuitiva** y que **el celular no se vea cargado**.

Se combinan tres ideas:

| Idea | Qué es | Dónde se usa |
|---|---|---|
| **D · Cada formulario con su cara** | Una franja de color arriba con ícono, título y una línea de ayuda. El botón principal es del mismo color. | En todos los formularios, en la compu y en el celular |
| **A · Elegir tocando** | Las listas cortas dejan de ser desplegables: pasan a ser botones grandes (tarjetas con ícono o pastillas). Abajo, una línea "Vas a crear: …". | En la compu |
| **B · Paso a paso** | En el celular, una pregunta por pantalla, con barra de avance; tocar una opción pasa sola al siguiente paso; al final, "Revisar". | En el celular (Nueva OT y Finalizar) |

### Código de colores (D)

| Formulario | Color de la franja y del botón | Texto encima | Ícono |
|---|---|---|---|
| Crear o editar una OT, programación | Naranja `#EA6A25` (`--marca-naranja`) | Oscuro `#172B36` | `orden` |
| Lugar nuevo / editar lugar | Cian `#1B9FB5` (`--marca-cian`) | Oscuro `#0E2A33` | `lugar` |
| Finalizar una OT | Verde `#22633E` (`--exito`) | Blanco | `finalizar` (nuevo) |
| Cancelar una OT | Rojo `#A52A27` (`--error`) | Blanco | `cerrar` |
| Usuarios y ajustes | Azul oscuro `#143D48` (`--lateral`) | Blanco | `usuario` |

Contraste revisado: texto oscuro sobre naranja y cian; blanco sobre verde, rojo y azul oscuro (todos ≥ 4.5:1).
Nunca blanco sobre naranja o cian (no llega al contraste).

## 2. Qué NO cambia (muy importante)

- **La lógica no se toca**: validaciones, envío, cola sin señal (`offline/`), número de comanda, recurrencia, tramos,
  entre calles/altura, monto aproximado, gasto real, fotos. Se cambia **cómo se ve y cómo se elige**, no qué se manda.
- Los datos que viajan al backend son los mismos (mismos nombres de campo y valores: `PODA`, `ALTA`, `RECLAMO_VECINAL`…).
  **No hay cambios en el backend.**
- Accesibilidad de `GUIA_ESTILOS.md`: etiqueta visible, `aria-describedby`, foco, 44 px mínimo, errores debajo del campo.
- Los pop-ups siguen usando `hooks/useDialogo.js` (foco, Escape, Tab que da la vuelta).

## 3. Decisiones tomadas (se pueden cambiar antes de arrancar)

1. **Botones grandes = radios de verdad.** Cada grupo es un `<fieldset>` con `<legend>` y `<input type="radio">` escondido
   visualmente dentro de un `<label>` con forma de tarjeta. Así funciona con teclado (flechas) y lector de pantalla sin
   inventar nada.
2. **Corte compu/celular:** 760 px (el mismo que ya usan los formularios en `App.css`). Hook nuevo `useEsCelular()`
   copiando el patrón de `hooks/usePantallaAngosta.js`.
3. **El lugar sigue eligiéndose con la lista que ya existe** (en la compu se muestra como tarjeta con "Cambiar"; en el
   celular, paso 2, con un campo para filtrar y la lista). "Elegirlo en el mapa" queda **fuera de este plan** (idea para
   después).
4. **Monto aproximado y "¿Se repite?"** van juntos en un bloque plegable "Más opciones" (`<details>`), cerrado al abrir.
   Si hay un error ahí, se abre solo.
5. **Editar una OT en el celular** abre directo la pantalla "Revisar", con "Cambiar" en cada dato.
6. **Lugares que son calles:** la ubicación dentro de la calle (tramo / entre calles / altura) se queda como está hoy,
   dentro del bloque "¿Dónde?" en la compu y dentro del paso 2 en el celular.
7. **Textos de botones:** "Registrar orden" → **"Crear la orden"**; "Finalizar la OT" → **"Finalizar la orden"** (verde);
   "Cancelar la OT" → **"Cancelar la orden"** (rojo). Actualizar los tests y docs que los nombren.

## 4. Pasos (un paso = un commit)

Después de cada paso: `npm test`, `npm run lint` y `npm run build` **dentro de `frontend`**, y mirar la pantalla en
1440 px y en 390 px.

| Paso | Qué se hace | Archivos (por capa) | Commit sugerido |
|---|---|---|---|
| 0 | Preparar la rama | — | (sin commit) |
| 1 | Base de identidad: colores, encabezado e íconos | estilos, componente, íconos | `Agrega el encabezado con color e ícono para cada tipo de formulario` |
| 2 | Botones grandes para elegir (radios) + datos de las opciones | componente, reglas, estilos, tests | `Agrega los botones grandes para elegir opciones en los formularios` |
| 3 | Nueva OT en la compu (D + A) | componente, estilos | `Cambia el formulario de la orden por botones grandes y resumen` |
| 4 | Nueva OT en el celular, paso a paso (D + B) | hook, reglas, componente, estilos, tests | `Muestra la orden nueva paso a paso en el celular` |
| 5 | Finalizar (verde) en la compu y paso a paso en el celular | componente, reglas, estilos, tests | `Cambia la pantalla de finalizar una orden con sus colores y pasos` |
| 6 | El resto: Cancelar, Lugar, Usuario, Programación | componentes, estilos | `Aplica los colores y botones grandes al resto de los formularios` |
| 7 | Documentación y capturas | docs | `Documenta los formularios nuevos` |

### Paso 0 · Preparar
```
git checkout develop
git pull origin develop
git checkout -b feature/formularios-nuevos
cd frontend
npm ci
npm test
```
Antes de arrancar, mirar si hay PR abiertos que toquen `FormularioOrden.jsx`, `PopUpFinalizar.jsx`, `App.css` o
`estilos-cierre.css` (para no pisarse con nadie).

### Paso 1 · Base de identidad
- **Estilos** `frontend/src/index.css` (EXISTENTE): variables nuevas por tipo de formulario, por ejemplo
  `--formulario-crear`, `--formulario-crear-texto`, `--formulario-lugar`, `--formulario-finalizar`,
  `--formulario-cancelar`, `--formulario-ajustes` (con los valores de la tabla de arriba).
- **Estilos** `frontend/src/estilos-formularios.css` (NUEVO): `.encabezado-formulario` con modificadores
  `--crear`, `--lugar`, `--finalizar`, `--cancelar`, `--ajustes`; `.boton-formulario` del mismo color.
- **Componente** `frontend/src/components/EncabezadoFormulario.jsx` (NUEVO): props `tipo`, `icono`, `titulo`, `ayuda`,
  `etiqueta` (opcional, ej. "En edición" o "OT #128"), `idTitulo` (para `aria-labelledby`). Franja con el ícono en un
  cuadrado blanco de 52 px (40 px en celular), título en 26 px (20 px en celular).
- **Íconos** `frontend/src/components/Icono.jsx` (EXISTENTE): sumar `poda`, `pasto`, `pintura`, `bacheo`, `limpieza`,
  `otro`, `finalizar` (círculo con tilde), `atencion` (signo de exclamación). `alumbrado` puede usar `luminaria`.
  Trazos de referencia en `referencias/1-compu-nueva-ot.html`.
- Todavía no se usa en ninguna pantalla: solo se prepara.

### Paso 2 · Botones grandes para elegir
- **Reglas** `frontend/src/utils/ordenesTrabajo.js` (EXISTENTE): a cada opción sumarle datos de pantalla, sin cambiar
  `valor` ni `etiqueta`:
  - `TIPOS_TRABAJO`: `icono` y `ejemplo` (Poda → "Árboles y ramas"; Corte de pasto → "Plazas, banquinas, canteros";
    Pintura → "Bancos, cordones, juegos"; Bacheo → "Pozos en calles"; Limpieza → "Basura, yuyos, escombros";
    Alumbrado → "Luminarias apagadas o rotas"; Otro → "Algo que no está en la lista").
  - `PRIORIDADES`: `ayuda` (Baja → "Cuando haya tiempo"; Media → "Esta semana"; Alta → "En los próximos días";
    Urgente → "Hoy: hay riesgo para alguien") y `color`.
  - `ORIGENES`: sin cambios (salvo una etiqueta corta "Plan" para el celular, si hace falta).
- **Componente** `frontend/src/components/ElegirOpcion.jsx` (NUEVO): `<fieldset>` + `<legend>` + radios con forma.
  Props: `nombre`, `leyenda`, `opciones`, `valor`, `onCambiar`, `variante` (`'tarjetas'` con ícono, `'pastillas'`,
  `'prioridad'` con punto de color, `'filas'` con texto de ayuda para el celular), `error`, `idAyuda`, `deshabilitado`.
  El `onChange` arma un evento con `{ target: { name, value } }` para poder reusar `cambiar()` de `FormularioOrden`.
- **Estilos** `estilos-formularios.css`: elegido = borde de 2 px del color + fondo claro (naranja `#FFF1E8`, cian
  `#EFF8FA`, verde `#EFF8F1`); prioridad elegida = barra de 4 px abajo del color; foco visible con `--foco`.
- **Tests** `frontend/tests/ordenesTrabajo.test.js` (NUEVO): cada tipo y prioridad tiene ícono/ayuda; los `valor`
  siguen siendo los del backend.

### Paso 3 · Nueva OT en la compu (D + A) — ver `capturas/1-compu-nueva-ot.png`
- **Componente** `frontend/src/components/FormularioOrden.jsx` (EXISTENTE). Cambiar solo el JSX:
  - Arriba `EncabezadoFormulario tipo="crear"`: "Nueva orden de trabajo" / "Pedir un trabajo · tocá una opción en
    cada bloque". Al editar: "Editar orden #N" con etiqueta "En edición".
  - Dos columnas: izquierda **1 · Tipo de trabajo** (tarjetas 4 por fila, 92 px de alto) y **"Contalo en una línea"**
    (la descripción); derecha **2 · ¿Dónde?** (tarjeta del lugar elegido + "Cambiar", y debajo lo de la calle si es
    una calle), **3 · ¿De dónde surge?** (pastillas), **4 · ¿Qué tan urgente?** (prioridad) y **"Más opciones"**
    (monto aproximado + `SeccionRecurrencia`).
  - Pie: "Vas a crear: **Poda en Plaza principal · prioridad alta**" + Cancelar + "Crear la orden" naranja.
  - El texto del resumen sale de una función nueva `resumenDeLaOrden(datos, lugares)` en
    `frontend/src/utils/ordenesTrabajo.js` (con test): si falta algo, dice qué falta ("Elegí el tipo de trabajo").
- Mantener: `noValidate`, errores por campo, `accesibilidad()`, mensajes de sin señal, `guardadoIncierto`, todos los
  `disabled`.

### Paso 4 · Nueva OT en el celular, paso a paso (D + B) — ver `capturas/3-…` a `7-…`
- **Hook** `frontend/src/hooks/useEsCelular.js` (NUEVO): `matchMedia('(max-width: 760px)')`, igual que
  `usePantallaAngosta.js`.
- **Reglas** `frontend/src/utils/pasosOrden.js` (NUEVO, sin React):
  - `PASOS_ORDEN = ['tipo', 'lugar', 'prioridad', 'detalle', 'revisar']`.
  - `validarPaso(paso, datos, …)` → reusa las mismas validaciones de `FormularioOrden` (moverlas acá si hace falta,
    sin cambiar los mensajes).
  - `pasoSiguiente(paso)`, `pasoAnterior(paso)`, `porcentajeAvance(paso)`, `primerPasoConError(errores)` (si el
    backend devuelve un error, volver a ese paso).
  - `pasoInicial({ editando })` → `'revisar'` al editar.
- **Componente** `frontend/src/components/FormularioOrden.jsx`: si `useEsCelular()` es true, mostrar una pregunta por
  vez (los mismos campos, envueltos). Mejor separar en `frontend/src/components/PasosOrden.jsx` (NUEVO) que recibe
  `datos`, `errores`, `cambiar` y `enviar` desde `FormularioOrden`, así **el envío y la cola siguen en un solo lugar**.
  - Barra naranja arriba: volver, "Nueva orden · 2 de 4", cerrar, barra de avance.
  - Pasos 1 y 3: tocar una fila elige y avanza sola. Paso 2: campo para filtrar + lista de lugares (y lo de la calle).
    Paso 4: descripción, origen (pastillas) y "Más opciones". Botón "Revisar y crear".
  - "Revisar": tarjeta con el tipo arriba (fondo `#FFF1E8`), filas Dónde / Urgencia / Surge de con "Cambiar", aviso
    de que sin señal se guarda en el celular, botón "Crear la orden".
  - Al pasar de paso, mover el foco al título del paso (para lector de pantalla y teclado).
- **Tests** `frontend/tests/pasosOrden.test.js` (NUEVO).

### Paso 5 · Finalizar (verde) — ver `capturas/2-compu-finalizar-ot.png` y `8-celular-finalizar-paso1.png`
- **Componente** `frontend/src/components/PopUpFinalizar.jsx` (EXISTENTE):
  - Encabezado `EncabezadoFormulario tipo="finalizar"`: "Finalizar la orden #N", debajo descripción · lugar.
  - La casilla "El lugar quedó funcionando" pasa a **dos botones grandes** "Sí, quedó bien" / "No, sigue con
    problemas" (un `ElegirOpcion` con dos opciones). Se sigue mostrando solo si `casilla.mostrar`, y arranca en
    `casilla.marcada`. El aviso de `casilla.aviso` queda debajo.
  - Gasto: campo grande con "$", y al lado pastillas "Declarado al crear: $X" y la diferencia (ya existe
    `textoDiferencia`).
  - En la compu: dos columnas (izquierda estado + gasto, derecha comentario + fotos). En el celular: **3 pasos**
    (¿quedó funcionando? → ¿cuánto se gastó? → comentario y fotos → "Finalizar la orden"). Si `casilla.mostrar` es
    false, arranca en el paso 2 y dice "1 de 2".
  - Botón "Finalizar la orden" **verde** (`--formulario-finalizar`, texto blanco).
- **Reglas** `frontend/src/utils/cierreOrden.js` (EXISTENTE): `pasosDeFinalizar(casilla)` y `textoResumenCierre(…)`
  ("Vas a cerrar: Poda en Plaza principal · quedó funcionando · $42.000"), con tests en `tests/cierreOrden.test.js`.
- **Estilos** `frontend/src/estilos-cierre.css` (EXISTENTE): ventana más ancha en la compu (~900 px) para las dos
  columnas.

### Paso 6 · El resto de los formularios (solo D, y A donde hay opciones cortas)
| Formulario | Archivo (EXISTENTE) | Cambio |
|---|---|---|
| Cancelar una OT | `components/PopUpCancelar.jsx` | Encabezado rojo, botón "Cancelar la orden" rojo |
| Lugar nuevo desde el mapa | `components/FormularioLugarMapa.jsx` | Encabezado cian; "¿Qué querés registrar?" con tarjetas Luminaria / Calle / Lugar; botón cian |
| Lugar (Más → Lugares) | `components/FormularioPunto.jsx` | Encabezado cian; tipo de lugar con tarjetas |
| Nueva o vieja | `components/ElegirAntiguedad.jsx` | Pastillas "Nueva (LED)" / "Vieja" (si hoy es otra cosa) |
| Usuario | `components/FormularioUsuario.jsx` | Encabezado azul oscuro; rol con pastillas |
| Programación | `components/FormularioRegla.jsx` | Encabezado naranja; tipo y prioridad con `ElegirOpcion` |

Los formularios largos de la compu (Usuario, Programación, Lugar) **no** pasan a paso a paso en el celular: solo
toman la franja y los botones grandes.

### Paso 7 · Documentación
- `frontend/GUIA_ESTILOS.md` (EXISTENTE): sección nueva "Formularios con identidad" (tabla de colores, cuándo usar
  `ElegirOpcion`, regla compu/celular) y actualizar "Pop-ups de cierre" (Finalizar ahora es verde).
- `CIERRE_DE_OT.md` (EXISTENTE): botones y pasos nuevos.
- `frontend/diseno/formularios/README.md`: dejar esta carpeta como referencia del diseño.
- Capturas finales en 1440 y 390 px de: Nueva OT, Finalizar, Cancelar, Lugar nuevo.

## 5. Cómo probar a mano (al final)
1. Encargado → Trabajos → Nueva orden: elegir todo con el mouse y con el teclado (Tab y flechas). El resumen del pie
   cambia en vivo. Dejar algo sin elegir y apretar "Crear la orden": tiene que marcar el error en ese bloque.
2. Lo mismo con un lugar que sea **calle** (tramo / entre calles / altura) y con **"¿Se repite?"**.
3. Editar una OT: título "Editar orden #N", "En edición", Cancelar.
4. Achicar a 390 px (F12 → celular): la Nueva OT es paso a paso; volver atrás no pierde lo elegido; "Revisar" →
   "Cambiar" lleva al paso correcto.
5. **Sin señal** (F12 → Red → Sin conexión): crear una OT en el celular → queda en el cuaderno como antes.
6. Capataz → Mis tareas → Finalizar: con y sin la pregunta de "¿quedó funcionando?", con gasto menor y mayor que lo
   declarado, con fotos. Cancelar: botón rojo.
7. Después del deploy, si no aparece lo nuevo: es el service worker ("Actualizar" o Anular registro).

## 6. Riesgos
- `FormularioOrden.jsx` es largo (431 líneas) y tiene mucha lógica: **mover JSX, no lógica**. Si un cambio obliga a
  tocar `enviar()` o `registrar()`, frenar y revisar.
- La ventana de Finalizar en el celular ya ocupa toda la pantalla: con pasos, el botón tiene que seguir siempre a la
  vista.
- Hay pantallas de prueba (Playwright) que buscan textos como "Finalizar la OT": actualizarlas con los textos nuevos.
