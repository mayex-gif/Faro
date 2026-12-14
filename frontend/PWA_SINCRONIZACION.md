# PWA — Sincronización sin señal (Sprint 3)

Segunda parte de la [tarjeta PWA: Sincronización Offline](https://trello.com/c/2RRyfzp1). La primera parte (#41, [PWA_CONSULTA_LOCAL.md](./PWA_CONSULTA_LOCAL.md)) permite **consultar** las tareas sin señal; esta permite **hacer cambios** sin señal, mandarlos solos cuando vuelve la red y resolver en el backend los conflictos con lo que otra persona cambió mientras tanto.

## 1. La idea en tres frases

- **El cuaderno:** lo que se hace sin señal se anota en el celular (IndexedDB) y la pantalla lo muestra como hecho, con la marca **"Sin enviar"**.
- **El número de comanda:** cada anotación lleva un número único (`operacionId`, un UUID que inventa el celular). Si el servidor la recibe dos veces (el celular no supo si llegó y la reintentó), la aplica **una sola vez**: nunca se duplica un cambio, un evento de la ficha ni una OT.
- **"Yo la vi en Planificada":** cada cambio de estado dice en qué estado estaba la OT cuando se tocó el botón. Si en el servidor ya está en otro, **no se pisa** el trabajo de otra persona: se avisa y decide la persona.

**Regla determinista: gana el primero que llega al servidor; un cambio hecho sobre un estado viejo no pisa lo que hizo otro.**

## 2. Decisiones del equipo (26/10/2026)

| # | Pregunta | Decisión |
|---|---|---|
| 1 | ¿Qué se puede hacer sin señal? | El **capataz** inicia/finaliza sus tareas. **Encargado y mesa** crean OT nuevas (si FARO ya estaba abierto cuando se cortó la señal). Editar una OT o cambiarle el estado desde Trabajos sigue necesitando señal. |
| 2 | Si al volver la red el cambio ya no vale | Se avisa y **decide la persona solo si todavía se puede**: "Aplicar igual" o "Descartar". Si ya no se puede (OT cerrada, de otra cuadrilla, borrada, lugar borrado) → solo "Entendido". |
| 3 | ¿Y si la sesión venció o la cuenta fue dada de baja? | El cuaderno **espera a que vuelva a entrar la misma persona** (nunca se manda con otra cuenta). Si al entrar la cuenta figura desactivada, se ofrece descartar. |
| 4 | ¿Dónde se ve lo pendiente? | **Cartel** con el detalle (Mis tareas, Trabajos y la consulta local) **y contador** en la barra de arriba. |
| 5 | (Sprint 4, 08/11/2026) ¿Comentarios y fotos sin señal? | Sí, para los tres roles: el comentario y sus fotos (ya achicadas) van al mismo cuaderno como un tercer tipo de renglón, `COMENTARIO`, y se mandan al `PUT /api/ordenes-trabajo/{id}/comentarios/{operacionId}` de siempre (como formulario). Ver [COMENTARIOS_Y_FOTOS.md](../COMENTARIOS_Y_FOTOS.md#4-sin-señal). |
| 6 | (12/12/2026) ¿Gastos extra del día sin señal? | Sí, el **capataz**: el gasto (concepto y monto) va al cuaderno como un cuarto tipo de renglón, `GASTO_EXTRA`, y se manda al `PUT /api/sincronizacion/gastos-extra/{operacionId}` con `{hechoEn, concepto, monto}`. Se intenta primero el envío y, si no hay señal o el servidor falla, se anota con el mismo número. El encargado carga con `POST /api/gasto-diario/extras` (necesita elegir el día) y no usa el cuaderno. |

## 3. Backend: la "ventanilla de comandas atrasadas"

Endpoints aparte de `/api/ordenes-trabajo` (que no cambia). Son **PUT** con el número de comanda en la dirección: PUT significa "dejá esto así", y repetirlo deja todo igual.

| Endpoint | Body | Quién |
|---|---|---|
| `PUT /api/sincronizacion/cambios-estado/{operacionId}` | `{ ordenId, estadoId, estadoAnteriorId, hechoEn, lugarFunciona?, gastoReal?, gastoAdicional?, terminadoEn? }` (los tres últimos, solo al finalizar con el pop-up; `gastoAdicional` solo lo traen las comandas guardadas con el pop-up anterior: ver `CIERRE_DE_OT.md`) | encargado y capataz |
| `PUT /api/sincronizacion/altas-orden/{operacionId}` | `{ orden: { descripcion, tipo, origen, prioridad, lugarId }, hechoEn }` | encargado y mesa |

- Responde **200** con la OT. Si la misma comanda vuelve a llegar, responde lo mismo que la primera vez (la OT como está ahora, o el mismo conflicto) **sin volver a aplicarla**. Un número usado por otra persona u otra OT → 409.
- **Conflicto → 409** con `errores.motivo`, `errores.sePuedeAplicar` (`"true"`/`"false"`) y, si corresponde, `errores.estadoActualId` y `errores.estadoActual`:

| Motivo | Cuándo | ¿Aplicar igual? |
|---|---|---|
| `ESTADO_CAMBIADO` | otra persona la movió antes | solo si existe el camino desde el estado actual |
| `ORDEN_CERRADA` | ya está Finalizada o Cancelada | no |
| `OTRA_CUADRILLA` | se reasignó y ya no es de la cuadrilla del capataz | no |
| `ORDEN_NO_EXISTE` / `DATO_NO_EXISTE` | se borró la OT, el estado o el lugar | no |
| `CAMINO_NO_PERMITIDO` / `SIN_PERMISO` | las reglas de siempre lo rechazan | no |

- Si alguien ya la había dejado como se quería ("ya estaba así"), responde 200 **sin** otro evento en la ficha.
- **Todo queda registrado** en la tabla `operaciones_sincronizadas` (número, tipo, quién, qué OT, estado pedido y visto, `hecho_en`, `recibida_en`, `APLICADA`/`CONFLICTO`, motivo).
- Dos cambios de la misma OT a la vez: `OrdenTrabajoRepository.buscarParaCambiar` "agarra" la OT (`SELECT … FOR UPDATE`) y el segundo espera al primero. Dos envíos de la misma comanda a la vez: el segundo choca con la clave y responde lo del primero.
- Código: `SincronizacionController`, `SincronizacionService` (usa `OrdenTrabajoService`: no repite reglas), `OperacionSincronizada`, `ConflictoSincronizacionException` (+ `ManejadorDeErrores`). Tests: `SincronizacionServiceTest` (32) y `SincronizacionControllerTest` (16).

### 3.1. La hora real de carga (09/12/2026)

Vino de un comentario de un profesor en la exposición. Antes, `hechoEn` llegaba
al servidor y se guardaba **solo** en la tabla de comandas: la OT nacía con
`LocalDateTime.now()`, o sea la hora en que volvió el internet. Una OT cargada a
las 8 de la mañana en un barrio sin señal, que sincronizaba a las 18, quedaba
con las 18. Eso arruina cualquier medición de "cuánto tardamos en responder un
reclamo", y no se nota mirando la pantalla.

- **Ahora la hora de carga se conserva.** El alta sin señal usa el `hechoEn` del
  celular como `fecha_creacion` de la OT. `hechoEn` **sigue guardándose** en
  `operaciones_sincronizadas`: queda en los dos lugares.
- **Si el reloj del celular está mal, se usa la del servidor.** Si `hechoEn`
  viene vacío o en el futuro, no se le cree. Es la misma regla que ya usaban los
  comentarios (`ComentarioService.horaValida`).
- **Quedan las dos fechas.** La OT guarda `fecha_creacion` (cuándo se cargó) y
  `recibida_en` (cuándo llegó al servidor), igual que un comentario guarda
  `hecho_en` y `recibido_en`. Con las dos juntas se puede decir "creada a las 8,
  sincronizada a las 18", y se puede detectar un reloj mal puesto. Las OT de
  **antes** de este cambio tienen `recibida_en` vacío: de esas no se sabe cuándo
  llegaron. La columna la agrega Hibernate solo (`ddl-auto=update`), y por eso
  `recibida_en` acepta vacíos: pedirla obligatoria fallaría sobre las filas que
  ya existen.
- **La conversión de huso es al mismo instante** (`atZoneSameInstant`), porque
  `hechoEn` trae el huso del celular y `fecha_creacion` no lo tiene. Hacerlo mal
  corre el dato tantas horas como diferencia haya, no se ve en pantalla y
  aparece meses después en un número que nadie puede explicar. Lo cuida un test
  con huso +09:00 (`OrdenTrabajoServiceTest`), a propósito distinto del `-03:00`
  de acá: con `-03:00` el test pasaría igual aunque la conversión estuviera mal.
- **Al cerrar, la hora que escribió la persona gana sobre todas.** El pop-up de
  "Finalizar" tiene un campo "¿Cuándo terminó el trabajo?" (`terminadoEn`), que
  viaja en la comanda y le gana al `hechoEn`: el `hechoEn` sabe cuándo se
  **cargó** el cierre, no cuándo se **terminó** el trabajo, y sin señal pueden ser
  días distintos. Ese campo **solo viaja si la persona lo toca**, porque
  mandarlo siempre dejaría sin poder cerrar una OT a cualquiera con el reloj
  adelantado (el backend rechaza una hora futura con 400, mientras que un
  `hechoEn` futuro lo descarta en silencio). El por qué completo está en
  [../CIERRE_DE_OT.md](../CIERRE_DE_OT.md), sección 2. Lo conserva
  `soloDatosDeCierre` en `offline/datosCola.js`, así que sobrevive a la cola y a
  "Aplicar igual".
- **Para qué sirve todo esto.** Con fechas confiables en las dos puntas, la ficha
  histórica puede decir cuánto tardó en atenderse una OT y cuánto llevó el
  trabajo, sin guardar ningún dato nuevo: ver la sección 9 de
  [../CIERRE_DE_OT.md](../CIERRE_DE_OT.md).
- **Ojo con los reportes:** `CalculoDesvioService` usa `fechaCreacion` cuando la
  OT no tiene fecha planificada, así que **el desvío de una OT cargada sin señal
  cambia** respecto de antes. El número nuevo es el correcto; el viejo estaba
  mal.
- Lo que **no** cambió: el cierre y los cambios de estado siguen guardando la
  hora del servidor, así que la ficha histórica sigue mostrando la hora en que
  llegó el cambio, no la hora en que se hizo. Es el mismo problema en otro lugar
  y es un trabajo aparte.
- Código: `OrdenTrabajoService.crear(pedido, hechoEn)` y su `horaDeCarga`,
  `OrdenTrabajo.recibidaEn`. Tests: `OrdenTrabajoServiceTest` y
  `OrdenTrabajoTest` (el `@PrePersist`, que es lo que sostiene todo: si pisara
  una `fecha_creacion` ya puesta, el arreglo no serviría de nada).

## 4. Frontend

| Archivo | Qué hace |
|---|---|
| `src/offline/datosCola.js` | Reglas del cuaderno (funciones puras): armar un renglón, qué hacer si falla (`REINTENTAR` / `SESION` / `CONFLICTO`), orden de envío, "aplicar igual", cómo se ve la lista con lo no enviado. |
| `src/offline/cola.js` | El cuaderno en IndexedDB (`faro-cola-cambios`, **aparte** de la copia local: al cerrar sesión no se borra). Avisa los cambios (`faro:cola-cambio`) también a otras pestañas (BroadcastChannel). |
| `src/api/sincronizacion.js` | El PUT a la ventanilla. |
| `src/offline/sincronizar.js` | El **cartero**: manda de a uno y en orden, solo con la sesión de la misma persona, con un candado entre pestañas (Web Locks). |
| `src/hooks/useColaCambios.js` | El cuaderno al día para las pantallas; `useCuandoSeEnvian` para el aviso "Volvió la señal: se envió…". |
| `src/components/AvisoCambiosPendientes.jsx` | El cartel: "N cambios sin enviar" y "N para revisar" con sus botones. |
| `src/components/BarraUsuario.jsx` | El contador de arriba. |
| `src/pages/PaginaMisTareas.jsx` | El capataz inicia/finaliza sin señal; recuerda la lista si se corta la señal. |
| `src/components/FormularioOrden.jsx`, `src/pages/PaginaOrdenes.jsx`, `src/components/TablaOrdenes.jsx` | OT nuevas: **siempre** con número de comanda (también con señal), así un reintento nunca la duplica. Sin señal aparece "Nueva · Sin enviar". |
| `src/offline/ConsultaLocal.jsx`, `src/offline/datosLocal.js` | La consulta local (`sin-conexion.html`) también inicia y finaliza. La copia guarda los estados (versión 2) y se pone al día con cada respuesta. |
| `src/pages/PaginaLogin.jsx` | En el ingreso: "Hay N cambios guardados de Fulano"; si la cuenta está desactivada, "Descartar". |
| `src/components/HojaComentarios.jsx`, `src/utils/ordenesTrabajo.js` | En la hoja de una OT: "Se cargó sin señal · sincronizada el …" cuando pasaron 2 minutos o más entre que se cargó y que llegó (`sincronizacionDemorada`). En la tabla **no** va, para no llenarla de texto. Una OT vieja (sin `recibidaEn`) o todavía sin enviar no muestra nada. Ver 3.1. |

**Cuándo manda el cartero:** al entrar, cuando vuelve la red (`online`), al volver a la pestaña, apenas se anota algo y, si falló, de nuevo a los 30 s, 1, 2, 4 y 5 min. Un 401 no toca nada: espera a que la persona vuelva a entrar.

**Envío con FARO cerrado (Background Sync, solo Chrome/Android):** sin señal se le pide al navegador que despierte al service worker cuando vuelva la red (`sync` con tag `faro-cola-cambios`). El worker (`scripts/envio-segundo-plano.js`) usa las mismas reglas: el build pega `datosCola.js` y `cola.js` dentro de `sw.js` (`scripts/armar-sw.js`). Para mandar necesita la cuenta y la dirección del backend, que se guardan en la tabla `sesion` del cuaderno y **se borran al cerrar sesión, al vencer la sesión o con un 401**. iPhone/Safari no tiene Background Sync: ahí manda la página (al abrir FARO, al volver la red o a la pestaña).

**Versión nueva después de un deploy:** el service worker pide primero a la red las páginas (`index.html`, `sin-conexion.html`; si no hay señal o tarda más de 4 s, usa la guardada). Con FARO abierto durante el deploy aparece **"Hay una versión nueva de FARO → Actualizar"** (`AvisoVersionNueva.jsx`, `src/offline/registrar.js`): la recarga la decide la persona. ⚠️ El **primer** deploy con este cambio todavía lo recibe el service worker viejo: esa vez hay que cerrar las pestañas de FARO.

## 5. Límites conocidos

- FARO no abre de cero sin señal (tiene que verificar la cuenta): sin señal se entra por **Consultar copia local** (solo capataz). El encargado y la mesa crean OT sin señal solo si FARO ya estaba abierto.
- Una copia local guardada antes del 26/10/2026 (versión 1) no se muestra: hay que tocar "Actualizar copia local" una vez con señal.
- Si se recibe un cambio por Background Sync, la copia local se pone al día recién la próxima vez que se guarde.
- Los comentarios con fotos ocupan lugar en el celular mientras esperan (~300–400 KB por foto) y la consulta local no los muestra.

## 6. Cómo probar

**En la compu (Docker, modo desarrollo: sin service worker).** Hace falta el backend nuevo: `docker compose up --build` (en Swagger tiene que aparecer "Sincronización sin señal").

1. Entrar como capataz. Con las tareas ya cargadas: **F12 → Red (Network) → "Sin conexión" (Offline)**.
2. Tocar **Iniciar** o **Finalizar**: la tarjeta queda con "Sin enviar", aparece el cartel y el contador. Ir al Mapa y volver: la lista sigue.
3. Volver a **"Sin limitación"**: en unos segundos se envía y aparece "Volvió la señal: se envió 1 cambio…".
4. Conflicto: sin señal, Iniciar una tarea; desde otra ventana, como encargado, volverla a Pendiente; devolver la red → "1 cambio para revisar" con **Aplicar igual / Descartar**.
5. Como mesa de entradas, en Trabajos, registrar una OT sin señal → "Nueva · Sin enviar"; al volver la red se registra con su número.
6. Sin señal, cerrar sesión: el ingreso muestra los cambios guardados; al volver a entrar se envían.
7. **La hora de carga** (ver 3.1): sin señal, registrar una OT y **anotar la hora exacta**; dejar pasar un rato largo (media hora o más, así la diferencia es obvia); devolver la red. La columna "Creada" tiene que mostrar **la hora anotada**, no la de ahora. Repetir con el **reloj del celular adelantado** unas horas: ahí tiene que quedar la hora del **servidor**. Y una OT creada **con** señal tiene que seguir quedando con la hora de ahora.

La lista completa de prueba manual de la hora de carga, ordenada por riesgo, está en [`diseno/fecha-real-de-creacion/PLAN.md`](../diseno/fecha-real-de-creacion/PLAN.md) (punto 6). Incluye lo de al lado que conviene mirar: los filtros "Creada desde / hasta", el orden por fecha en los listados y los números de los reportes de desvío.

**Con service worker** (abrir `sin-conexion.html` sin señal, versión nueva, Background Sync): con el build (`npm run build` + `npm run preview`, ver [PWA_CONSULTA_LOCAL.md](./PWA_CONSULTA_LOCAL.md#cómo-revisar)) o en Render.

**Pruebas de código:** backend `.\mvnw.cmd test` (711 al 09/12/2026; `BackendApplicationTests.contextLoads` falla sin la base de datos levantada); frontend, desde `frontend`, `npm test` (485, con una falla heredada en auditoría) y `npm run lint`. Además se probó todo con Playwright contra el backend real (red cortada de verdad, respuesta perdida, dos personas a la vez sobre la misma OT, cuenta dada de baja, deploy simulado y envío con FARO cerrado) a 390, 1280 y 1920 px.
