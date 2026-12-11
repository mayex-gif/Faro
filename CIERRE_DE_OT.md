# Finalizar y cancelar una orden de trabajo (Sprint 4 · pop-up de cierre)

Cuando una OT se **finaliza** sale un pop-up para contar cómo quedó el trabajo: si el lugar quedó funcionando, cuánto
se gastó en total, un comentario y fotos de evidencia. Cuando se **cancela**, un pop-up chico pide el motivo.
**Nada es obligatorio** y **todo anda sin señal**.

## 1. Quién puede qué

| Acción | Encargado | Capataz | Mesa de entradas |
|---|:-:|:-:|:-:|
| Finalizar o cancelar desde **Trabajos** | ✓ (todas) | — (no entra a Trabajos) | ✗ |
| Finalizar o cancelar desde **Mis tareas** | ✓ (eligiendo la cuadrilla) | solo OT de su cuadrilla | ✗ |
| Hacerlo **sin señal** (queda en el cuaderno del celular) | ✗ (ve el error y no pierde lo escrito) | ✓ | ✗ |

Son los mismos permisos de `PATCH /api/ordenes-trabajo/{id}/estado` (ver `LOGIN_Y_ACCESOS_BACKEND.md` §9).

## 2. El pop-up de "Finalizar"

Se abre con **"Pasar a Finalizada"** (Trabajos) o **"Finalizar tarea"** (Mis tareas). Reemplaza al cartel de confirmación del navegador.

| Parte | Qué hace |
|---|---|
| **"El lugar quedó funcionando"** (dos botones grandes: **"Sí, quedó bien"** y **"No, sigue con problemas"**; antes era una casilla) | Aparece **solo si el lugar está "Fuera de servicio"** (cualquier tipo: luminaria, calle o lugar). Viene en **"Sí, quedó bien"**, salvo que el lugar tenga **otros trabajos abiertos**: ahí viene en "No, sigue con problemas" con el aviso "Este lugar tiene N trabajo(s) abierto(s) más". "Sí" → el lugar vuelve a "Funciona"; "No" → queda como está. Una luminaria **a futuro** nunca se toca. **Lo que se manda al backend no cambió**: sigue viajando `lugarFunciona` como booleano (`true` o `false`) y se sigue omitiendo cuando no hay nada que preguntar. |
| **"¿Cuándo terminó el trabajo?"** | La **hora real de cierre** (`terminadoEn`). Es un `datetime-local` (fecha **y** hora) y no solo la hora, porque el caso que resuelve es "terminé ayer, lo cargo hoy". **Viene cargado con la hora de ahora**, y debajo: "Si lo terminaste antes de cargarlo, corregí la hora." Rechaza una hora **futura** o **anterior a la creación de la OT**. **Solo viaja si la persona lo toca** (el por qué, más abajo). |
| **"Monto aproximado declarado: $ X"** | El presupuesto que se cargó al crear la OT (o "No se declaró un monto"). No se cambia acá. |
| **"¿Cuánto se gastó en total?"** | El **gasto real** (`gastoReal`). **Viene cargado con el monto declarado** (vacío si no se declaró) y se corrige **hacia arriba o hacia abajo**. Debajo: "Contá también nafta, materiales o repuestos." y la **diferencia en vivo**: "Se gastó $ 5.000 menos de lo declarado" / "Se gastó $ 3.000 más de lo declarado" / "Lo mismo que se declaró". Número ≥ 0, hasta 12 enteros y 2 decimales; acepta `8000`, `8000,50` u `8000.50`. Rechaza `8.000` (en Argentina es ocho mil: se pide sin puntos de miles). Si se deja como vino, se guarda igual (queda confirmado que se gastó lo declarado); si se borra, no se informa. |
| **Comentario y fotos** | Se guardan como un **comentario de la OT** (el mismo muro de [COMENTARIOS_Y_FOTOS.md](./COMENTARIOS_Y_FOTOS.md)): hasta 1000 caracteres y 5 fotos, achicadas en el celular. |

- **"Finalizar la orden"** manda **primero el comentario** (si hay) y **después el cambio de estado**. Si el comentario falla, la OT sigue
  abierta y lo escrito queda en el pop-up para reintentar. Si el comentario llegó y falla el cambio de estado, al reintentar el comentario
  **no se repite** (usa el mismo número de operación).
- En la compu es una ventana en el medio, con el cuerpo en dos columnas y una franja verde arriba; en el celular ocupa toda la pantalla con los botones siempre a la vista abajo.
- **En el celular va de a un paso**: son **dos** pasos (gasto y evidencia) o **tres** si hay que preguntar por el estado del lugar
  (estado, gasto y evidencia). En el último paso aparece el botón "Finalizar la orden"; apretar Enter dentro de un campo en un paso
  anterior avanza al siguiente, no finaliza. **"¿Cuándo terminó el trabajo?" va en el paso del gasto, arriba**, así no suma una
  pantalla más en cada cierre. Si al finalizar la hora o el gasto tienen un error, vuelve a ese paso para que se vea.
- Antes de confirmar se muestra el resumen **"Vas a cerrar: …"** (por ejemplo, "Poda en Plaza principal · quedó funcionando · $ 12.000").
  Solo cuenta lo que realmente se va a mandar: el estado del lugar (si se pregunta) y el gasto (si es válido y no está vacío).
- Foco: al abrir va al título; **Tab** no se escapa de la ventana; **Escape** o "Volver" cierran y el foco vuelve al botón que la abrió.
  **No** se cierra tocando afuera (para no perder lo escrito por un toque sin querer).

**Por qué la hora viene cargada pero solo viaja si se la toca.** Mandarla siempre rompía dos cosas:

- **Sin señal** se manda el reloj del celular. Con un reloj adelantado, al servidor le llega una hora futura, responde **400** y el
  capataz **no puede cerrar la OT**: un reloj mal puesto lo dejaría sin trabajar. El `hechoEn` automático no tiene ese problema
  (si el reloj está mal, el backend lo descarta solo y usa la hora del servidor).
- **Con señal**, `fechaFinalizacion` pasaría a venir del reloj del navegador en vez del servidor, que es peor que antes.

Así el campo igual se ve, se lee y su valor por defecto es la respuesta correcta; el error duro queda para cuando alguien
escribió una hora, que es justo donde hace falta poder corregirla.

## 3. El pop-up de "Cancelar"

Se abre con **"Pasar a Cancelada"**. Pide un **motivo opcional** (hasta 974 caracteres): si se escribe, queda como comentario
**"Motivo de la cancelación: …"**. Sin casilla, sin gasto, sin fotos: **el lugar queda como está**.
En el celular es una hoja que sube desde abajo.

## 4. Sin señal (capataz)

- El comentario (con sus fotos) y el cambio de estado (con la casilla y el gasto total) van al **cuaderno del celular**, en ese orden
  (el comentario un milisegundo antes: el cartero manda primero lo más viejo). Ver [frontend/PWA_SINCRONIZACION.md](./frontend/PWA_SINCRONIZACION.md).
- El cartel del cuaderno dice qué se va a mandar: *"OT #5: pasar a Finalizada (El lugar queda funcionando · Gasto total $ 15.000)"*.
- "Aplicar igual" (después de un conflicto) conserva la casilla, el gasto y la hora de cierre.
- Si se tocó **"¿Cuándo terminó el trabajo?"**, esa hora viaja en la comanda (`terminadoEn`) y **gana sobre el `hechoEn`**: es la
  única que sabe cuándo terminó el trabajo de verdad, no cuándo se cargó el cambio en el celular.
- Si al volver la señal **otra persona ya había finalizado la OT**: no es un conflicto; si la OT todavía no tenía gasto total, se guarda
  el del capataz (si ya tenía, queda el primero que llegó). La casilla en ese caso **no** se aplica (el que la cerró ya decidió).
- Comandas viejas (de antes del pop-up) llegan sin casilla ni gasto: el backend hace lo de antes (una luminaria vuelve sola a "Funciona").
- Comandas que quedaron en el cuaderno con el pop-up anterior ("¿Hubo algún otro gasto?", `gastoAdicional`) se siguen mandando
  tal cual: el backend guarda gasto total = monto declarado + gasto adicional. El cartel las muestra como "Gasto adicional $ X".

## 5. Dónde se ve después

| Dónde | Qué |
|---|---|
| **Trabajos** (tabla) | Debajo del estado: "Gastado $ 15.000 (−$ 5.000)" (la diferencia con lo declarado; sin monto declarado, solo "Gastado $ 15.000"). |
| **Ficha histórica** del lugar (línea de tiempo) | En "Pasó a Finalizada": "El lugar volvió a funcionar · Se gastó $ 15.000 ($ 5.000 menos de lo declarado) · Tardó 3 días en atenderse · El trabajo llevó 2 h" (o "El lugar siguió fuera de servicio"). Los dos tiempos salen de la bitácora, no de datos nuevos. |
| **Comentarios y fotos** de la OT | El comentario y las fotos del cierre, o "Motivo de la cancelación: …". |
| **Reportes** | Indicador **"Total gastado en OTs finalizadas"** = lo gastado en total, con "Declarado $ 20.000 · Diferencia −$ 5.000" debajo (una OT finalizada sin gasto informado cuenta lo declarado). Gráfico **"Monto gastado"**: dos barras por período, **una al lado de la otra** (verde: declarado; naranja: gastado), con la diferencia en el globo y en la tabla. |
| **CSV "Trabajos finalizados"** | Columnas **"Monto Aproximado Declarado"**, **"Gasto Real"** y **"Diferencia"** (si no se informó el gasto, las dos últimas quedan vacías). |

## 6. Probarlo en la compu

1. `docker compose up --build` (el backend cambió: las columnas nuevas las crea `ddl-auto` al arrancar).
2. Como **encargado**: Trabajos → una OT "En curso" cuyo lugar esté "Fuera de servicio" → "Pasar a Finalizada" → marcar la casilla,
   corregir el gasto total (ej. de `20000` a `15000`: debajo dice "Se gastó $ 5.000 menos de lo declarado"), un comentario y una
   foto → "Finalizar la orden". Ver: el gasto debajo del estado, el lugar en "Funciona" (mapa o
   Infraestructura), la ficha histórica y Más → Reportes.
3. Como **capataz** (Mis tareas): lo mismo con "Finalizar tarea". Para la casilla desmarcada, crear otra OT abierta en el mismo lugar.
4. **Sin señal**: F12 → **Network** → "Offline" → finalizar con comentario y gasto → aparece "Sin enviar" y el cartel con el detalle →
   volver a "No throttling" → se manda solo.
5. **Cancelar**: "Pasar a Cancelada" → escribir un motivo → aparece en "Comentarios".
6. **La hora de cierre**: finalizar una OT **sin tocar** "¿Cuándo terminó el trabajo?" → en F12 → Network, el `PATCH` **no** lleva
   `terminadoEn`, y la fecha queda con la hora del servidor. Repetir **corrigiendo** la hora (ej. dos horas antes) → ahora sí
   viaja, y la ficha histórica muestra esa hora. Probar los dos errores: una hora **futura** y una **anterior a la creación** de
   la OT (las dos tienen que frenar el envío antes de salir).
7. **Cuánto tardó** (sección 9): en la ficha histórica de ese lugar, el renglón "Pasó a Finalizada" tiene que decir cuánto tardó
   en atenderse y cuánto llevó el trabajo. Comparar con una OT **cancelada**: esa no muestra ninguno de los dos.

## 7. Backend (para quien lo mantenga)

| Endpoint | Body | Respuestas |
|---|---|---|
| `PATCH /api/ordenes-trabajo/{id}/estado` | `{ estadoId, lugarFunciona?, gastoReal?, gastoAdicional?, terminadoEn? }` | 200 · 400 · 403 · 404 · 409 |
| `PUT /api/sincronizacion/cambios-estado/{operacionId}` | `{ ordenId, estadoId, estadoAnteriorId, hechoEn, lugarFunciona?, gastoReal?, gastoAdicional?, terminadoEn? }` | 200 · 400 · 409 |

- `lugarFunciona`, `gastoReal` y `gastoAdicional` solo valen al **finalizar** (estado de cierre que no es una cancelación; "Cancelada"
  se reconoce por el nombre). En otro cambio de estado → **400** (`errores.lugarFunciona` / `errores.gastoReal` / `errores.gastoAdicional`).
  Gasto negativo o con más de 2 decimales → 400.
- **`gastoReal`** = cuánto se gastó en total. **`gastoAdicional`** es el dato del pop-up anterior ("lo que se gastó de más"): se sigue
  aceptando para las pantallas guardadas por el service worker y las comandas del cuaderno. Si llega solo, se guarda
  `gastoReal = (montoAproximado ?? 0) + gastoAdicional`; si llegan los dos, gana `gastoReal` (`CambioEstadoRequestDTO.gastoTotal`).
  La respuesta (`OrdenTrabajoDTO`) trae `gastoReal` (ya no `gastoAdicional`).
- `lugarFunciona`: `true` → `estadoOperativo = true`; `false` → no se toca; **sin el dato** → lo de antes (luminaria → Funciona, el resto no).
  Una luminaria a futuro (`instalada = false`) nunca se toca. Lógica: `OrdenTrabajoService.dejarElLugarComoDijeron`.
- Sin el dato del gasto **no se borra** uno que ya tenía la OT.
- Columnas (las crea `ddl-auto=update`; no son enums, no aplica la trampa del `CHECK`): `ordenes_trabajo.gasto_real`,
  `eventos_orden.gasto_real`, `eventos_orden.lugar_funciona`. Las columnas viejas `gasto_adicional` (de la primera versión del pop-up)
  quedan en la base sin usar: al arrancar, `config/InicializadorGastoReal` pasa una sola vez las filas que tenían gasto adicional
  al gasto real con la misma cuenta (en una base nueva no hace nada).
- La bitácora (`EventoOrden.finalizacion`) guarda el gasto y si el lugar **volvió a funcionar** (`true`), **siguió fuera de servicio**
  (`false`) o no corresponde (`null`: ya funcionaba). La historia (`EventoHistoriaDTO`) los devuelve como `gastoReal`, `montoAproximado` (lo declarado,
  solo si hay gasto) y `lugarFunciona`.
- **`terminadoEn`** (`OffsetDateTime`, con huso) es **la hora en que terminó el trabajo**, no cuándo se cargó. Solo vale al
  **finalizar** (en otro cambio de estado → 400, `errores.terminadoEn`). Se rechaza si es **futura** o **anterior a la
  `fechaCreacion` de la OT**, y en los dos casos **no se guarda nada**. Se pasa a la hora del servidor con
  `atZoneSameInstant` (nunca `toLocalDateTime()`, que tira el huso y corre el instante).
- Precedencia de "cuándo pasó esto", de la fuente que más sabe a la que menos: **1)** `terminadoEn`, la hora que escribió la
  persona; **2)** `hechoEn`, cuándo se cargó el cambio en el celular, si llegó y es creíble (una hora futura se descarta);
  **3)** la del servidor. Decide `OrdenTrabajoService.cambiarEstado`, y vale para `fechaFinalizacion` **y** para la fecha del
  evento de la bitácora, que quedan siempre iguales.
- Columna: `ordenes_trabajo.fecha_finalizacion` (no hay columna nueva; `terminadoEn` es de entrada, no se guarda aparte).
- "Ya estaba así" sin señal: `SincronizacionService.guardarElGastoQueFaltaba`.
- Reportes: `ReporteRepository.sumarGastosReales` (`SUM(COALESCE(gasto_real, monto_aproximado))`) y las series
  `sumarMontosPor{Dia,Semana,Mes}` devuelven `[período, monto declarado, gasto total]`; `DashboardGerencialDTO` trae
  `montoAproximadoTotal`, `gastoRealTotal` y `diferenciaGastoTotal`; `MontoPorPeriodoDTO` trae `montoAproximado`, `gastoReal` y
  `diferencia`. CSV en `ExportacionCsvService` ("Monto Aproximado Declarado", "Gasto Real", "Diferencia").

## 8. Frontend (para quien lo mantenga)

| Capa | Archivo |
|---|---|
| Reglas (sin React, con tests) | `src/utils/cierreOrden.js` → `tests/cierreOrden.test.js` |
| Pasos y resumen | En `src/utils/cierreOrden.js`: `pasosDeFinalizar(casilla)` devuelve los pasos del celular, en orden: `['estado', 'gasto', 'evidencia']` si hay que preguntar por el estado del lugar, o `['gasto', 'evidencia']` si no (tolera que no le pasen la casilla). `textoResumenCierre(orden, { casilla, lugarFunciona, gasto })` arma el texto del "Vas a cerrar: …" (el "Vas a cerrar:" lo pone el componente) |
| El celular | `src/hooks/useEsCelular.js` (corte en 760 px) |
| Envío (comentario + estado) | `src/api/cierreOrden.js` (`enviarCierre`) → `tests/enviarCierre.test.js` |
| Pop-ups | `src/components/PopUpFinalizar.jsx`, `src/components/PopUpCancelar.jsx`, estilos en `src/estilos-cierre.css` |
| Comportamiento de ventana | `src/hooks/useDialogo.js` (foco, Escape, Tab, página de atrás quieta) |
| Fotos elegidas | `src/hooks/useFotosElegidas.js` (achicar + vista previa) |
| Páginas | `src/pages/PaginaOrdenes.jsx` (Trabajos), `src/pages/PaginaMisTareas.jsx` (carga los lugares con `listarPuntos()` para saber si están fuera de servicio y los recuerda para usar sin señal) |
| Sin señal | `src/offline/datosCola.js` (`crearCambioEstado(..., { datosCierre })`, `cuerpoDeEnvio`), cartel en `src/components/AvisoCambiosPendientes.jsx` |
| Hora de cierre | `src/utils/cierreOrden.js` (`valorHoraLocal`, `validarHoraTerminado`, `armarFinalizacion`) → `tests/cierreOrden.test.js` |
| Mostrar el gasto | `src/components/TablaOrdenes.jsx` + `src/utils/cierreOrden.js` (`textoGastoDeLaOrden`), `src/utils/historia.js` (`cierreDelEvento`, `textoGastoDelEvento`) + `src/components/LineaDeTiempo.jsx`, `src/utils/reportes.js` (`resumenGastos`, `serieMontos`) + `src/components/GraficoMontos.jsx` + `src/pages/PaginaReportes.jsx` |

Los dos botones del estado del lugar guardan un texto (`'si'` / `'no'`), pero `PopUpFinalizar` lo traduce a booleano antes de
usarlo: `armarFinalizacion` hace `Boolean(lugarFunciona)` y `Boolean('no')` da `true` en JavaScript. Hay un test `SEGURIDAD: ...`
en `tests/cierreOrden.test.js` que lo vigila. Más detalles de los botones y los pasos en `frontend/GUIA_ESTILOS.md`.

Los colores del gráfico de montos (`COLORES_MONTOS` en `utils/reportes.js`: declarado `#1F8A6A`, gastado `#C2571A`) se validaron
juntos con el validador de paleta de la skill `dataviz` (también para daltonismo: ΔE 10,7 en deuteranopía).

## 9. Cuánto tardó la OT

En el renglón de cierre de la **ficha histórica** salen dos tiempos. **No se guarda ningún dato nuevo**: los dos se calculan con la
bitácora que ya se anotaba en cada cambio de estado.

| Texto | Qué mide |
|---|---|
| **"Tardó 3 días en atenderse"** | De la `fechaCreacion` a cuando alguien **empezó** el trabajo (`minutosDeEspera`). |
| **"El trabajo llevó 2 h"** | De cuando lo empezaron a la `fechaFinalizacion` (`minutosDeTrabajo`). |

**Ninguno de los dos es la "demora" de los reportes** (`CalculoDesvioService`, que compara lo planificado con lo ejecutado). Son
tres números distintos, y por eso estos dos textos **no usan esa palabra**.

**Cómo se sabe cuándo empezó el trabajo, sin escribir "En curso" a mano.** Los estados son configurables
(`InicializadorEstados` solo carga el flujo por defecto si la tabla está vacía), así que no se puede buscar por nombre. Y no
alcanza con "el estado que no es inicial ni de cierre": en el flujo por defecto hay **dos** (Planificada y En curso). Sale de los
datos de la propia OT: **el estado del que venía cuando se cerró es, por definición, el que se estaba trabajando**, y se busca la
**última** vez que entró a ese estado. Así una OT reabierta sale bien sola, sin ningún caso especial.

Devuelve **null** (y la pantalla no muestra nada) cuando no se puede saber:

- una OT **todavía abierta**;
- una OT **cerrada directo desde el estado inicial**: nace en ese estado sin anotarlo en la bitácora, así que no hay ningún evento
  que la haya puesto ahí;
- una OT **cancelada**, en los **dos** tiempos. La deducción de arriba vale solo para una finalización de verdad: se puede cancelar
  desde Pendiente o Planificada, que no son estados de trabajo. Sin esto, una OT que se planificó y se canceló decía "Tardó 1 día
  en atenderse" de un trabajo que nadie hizo. Por eso **una cancelación no cuenta como cierre** para este cálculo;
- fechas **al revés** (un reloj mal puesto): nunca un número negativo, que en pantalla no se entiende.

| Capa | Archivo |
|---|---|
| Cálculo (sin Spring, con tests) | `backend/.../services/CalculoDuracionOrden.java` → `CalculoDuracionOrdenTest.java` |
| Lo sirve | `HistoriaLugarService` (agrupa la bitácora por OT en memoria, **sin consultas nuevas**), `EventoHistoriaDTO` (`minutosDeEspera`, `minutosDeTrabajo`; solo en el renglón de cierre) |
| Lo muestra | `frontend/src/utils/historia.js` (`duracionLegible`, `cierreDelEvento`) → `tests/historia.test.js`, `src/components/LineaDeTiempo.jsx` |

Todo esto solo sirve si las fechas son confiables, que es para lo que están la **fecha real de creación** (ver
[frontend/PWA_SINCRONIZACION.md](./frontend/PWA_SINCRONIZACION.md)) y la **hora real de cierre** de la sección 2.
