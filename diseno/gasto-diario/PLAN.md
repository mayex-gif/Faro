# Plan — Gasto del día con cierre automático (00:00) o manual (12/12/2026)

Pedido del intendente (devolución de la demo): registrar el monto gastado en un día = suma del gasto de las OT
finalizadas ese día + gastos extra que no son de ninguna OT (ejemplo: la nafta del camión que pasó a buscar los
desechos de varias OT).

## Decisiones de Santino (12/12)
| Tema | Decisión |
|---|---|
| Pantalla | **A + C**: página propia "Gasto del día" (la caja del día, con flechas ‹ › para ver otros días) **y** una sección "Partes diarios" en Reportes. |
| Accesos | **Botón "Gasto de hoy $ …" arriba de Trabajos, solo en la compu** + **opción "Gasto del día" en el menú Más** (así se entra también desde el celular). ~~Nada nuevo en la pantalla del mapa.~~ Después de probar: también en el mapa, debajo de "Agregar lugar" (solo encargado, solo compu). |
| Cierre | **Automático a las 00:00** (hora de Argentina) **o manual** (botón "Cerrar el día"). |
| OT que llega tarde | Si una OT finalizada sin señal llega cuando su día ya está cerrado: **entra a ese día marcada** ("Llegó después del cierre"), el total se actualiza y se ve cuánto era al cerrar. |
| Gasto extra | **Solo concepto y monto.** |
| Permisos | **El encargado cierra el día; el capataz carga gastos extra.** |

## Decisiones chicas (propuestas por Claude; Santino puede cambiarlas)
- **Qué gasto cuenta de cada OT:** el mismo criterio que Reportes (#75): `COALESCE(gastoReal, montoAproximado)`. Si no tiene ninguno, la fila dice "Sin gasto informado" y suma $ 0.
- **Qué OT son "del día":** estado de cierre que no es cancelación (`isCierre()` y no `esCancelacion`), con `fechaFinalizacion` dentro de ese día **en hora de Argentina**. Las canceladas no aparecen.
- **Cierre "perezoso":** Render free se duerme y un reloj del backend no corre si está dormido. Por eso el cierre automático se dispara de **tres formas** (cualquiera alcanza; las tres llaman al mismo método, que es idempotente):
  1. `@Scheduled(cron = "0 0 0 * * *", zone = "America/Argentina/Buenos_Aires")` (si el servidor está despierto).
  2. Al arrancar el backend (`ApplicationRunner`).
  3. Al principio de cada pedido a `/api/gasto-diario/**`.
  Cierra los días **anteriores a hoy** que no estén cerrados y que tengan movimiento (OT o extras). En todos los casos se guarda `cerradoEn` = **00:00 del día siguiente** y `forma = "AUTOMATICO"`, aunque el pedido que lo disparó haya llegado a las 8:00. Los días sin movimiento no llevan fila: se muestran como "Sin gastos".
- **Cierre manual:** el encargado puede cerrar **hoy** antes de medianoche, o un día anterior que todavía no se cerró. Se guarda `forma = "MANUAL"`, `cerradoPor` (nombre del usuario) y la hora. **No hay "reabrir"** (no se pidió).
- **"Llegó después del cierre"** (OT y extras): una OT es tardía si su día está cerrado y su finalización **se registró en el servidor después de `cerradoEn`**. Para saberlo hace falta un campo nuevo, `OrdenTrabajo.finalizacionRecibidaEn` (`LocalDateTime`, **nullable**; las OT viejas quedan en null = no tardías). Se completa con la hora del servidor al finalizar (por `PATCH /estado` o por la ventanilla sin señal). `recibidaEn` (#81) **no sirve**: es cuándo llegó el **alta** de la OT, no el cierre. Con los extras pasa lo mismo, usando su `creadoEn`.
- **Total al cerrar:** el cierre guarda una foto (`totalOrdenesAlCerrar`, `totalExtrasAlCerrar`). La página muestra el total actual y, si cambió, "Al cerrar: $ X · Ajustes posteriores: +$ Y".
- **Capataz:** entra por Más → "Gasto del día" en **modo carga**: ve sus extras de hoy y el botón "+ Gasto extra". No ve las OT de otras cuadrillas, ni el total, ni "Cerrar el día". El extra siempre va al **día de hoy** (o al día de `hechoEn` si se cargó sin señal). Se puede borrar uno propio mientras el día está abierto.
- **Encargado:** ve todo, carga extras en cualquier día (abierto o cerrado; si está cerrado, el extra entra como ajuste posterior), borra extras y cierra el día.
- **Mesa de entradas:** no lo ve (no estaba en el pedido).
- **Sin señal:** el capataz puede cargar un extra sin señal. Va a la cola (el cuaderno) con `operacionId` y `hechoEn`, como las otras comandas, y entra por una ventanilla nueva de `/api/sincronizacion`.
- **Campos nuevos sin enums** (trampa conocida de Hibernate 7 + `ddl-auto=update`): `estado`/`forma` como `String`. **Columnas nuevas en tablas con datos: nullable** (trampa de Postgres).

## ⚠ Lo primero: la zona horaria
El backend **no fija zona horaria** en el código (no hay `spring.jackson.time-zone` ni `TimeZone.setDefault`). Antes de programar, **leer cómo se guardan hoy `fechaFinalizacion`, `fechaCreacion` y `terminadoEn` (#81)**. Según lo que salga:
- Definir **una sola constante** `ZONA_FARO = ZoneId.of("America/Argentina/Buenos_Aires")` (por ejemplo, en `config/`) y usarla en todo el cálculo del día.
- Si las fechas guardadas están en UTC, el rango del día es `[00:00 ART, 24:00 ART)` convertido a UTC. Si están en hora argentina, el rango es directo.
- **Anotar lo que se encontró en este plan** (sección "Notas de la investigación") antes de seguir. Si las fechas están mezcladas (algunas UTC, otras ART), **parar y avisarle a Santino**.
- Tests con OT finalizadas a las 23:30 y a las 00:30 de Argentina.

## Modelo de datos (backend)
- **NUEVO `models/CierreDiario`** (tabla `cierres_diarios`): `id`, `fecha` (`LocalDate`, única), `cerradoEn` (`LocalDateTime`), `forma` (`String`: `"AUTOMATICO"` / `"MANUAL"`), `cerradoPor` (`String`, null si es automático), `totalOrdenesAlCerrar`, `totalExtrasAlCerrar` (`BigDecimal` 14,2).
- **NUEVO `models/GastoExtra`** (tabla `gastos_extra`): `id`, `fecha` (`LocalDate`), `concepto` (`String`, obligatorio, máx. 120), `monto` (`BigDecimal` 14,2, > 0), `cargadoPor` (nombre), `usuarioId`, `cuadrillaId` (nullable), `creadoEn` (hora del servidor), `hechoEn` (nullable, hora del celular), `operacionId` (nullable, único: idempotencia sin señal).
- **EXISTENTE `models/OrdenTrabajo`**: + `finalizacionRecibidaEn` (`LocalDateTime`, nullable).

## API (backend)
| Método | Ruta | Quién | Qué |
|---|---|---|---|
| GET | `/api/gasto-diario?fecha=AAAA-MM-DD` | encargado | La caja del día: `{fecha, cerrado, cerradoEn, forma, cerradoPor, ordenes[{id, tipoTrabajo, lugarNombre, cuadrilla, gasto, gastoInformado, tardia}], extras[{id, concepto, monto, cargadoPor, tardio}], totalOrdenes, totalExtras, total, totalAlCerrar, ajustesPosteriores}`. Sin `fecha` = hoy. |
| GET | `/api/gasto-diario/hoy/resumen` | encargado | `{total, cantidadOrdenes}` para el botón "Gasto de hoy" y el menú. |
| GET | `/api/gasto-diario/mis-extras` | capataz | Sus extras de hoy. |
| POST | `/api/gasto-diario/extras` | encargado, capataz | `{concepto, monto, fecha?}` (`fecha` solo la usa el encargado; el capataz siempre hoy). |
| DELETE | `/api/gasto-diario/extras/{id}` | encargado; capataz solo el suyo con el día abierto | Borra un extra. |
| POST | `/api/gasto-diario/{fecha}/cerrar` | encargado | Cierre manual. 409 si ya está cerrado; 400 si la fecha es futura. |
| GET | `/api/gasto-diario/partes?desde&hasta&atajo` | encargado | Lista de días con movimiento: `{fecha, cerrado, forma, cerradoPor, cerradoEn, total, cantidadOrdenes, cantidadTardias}`. |
| GET | `/api/gasto-diario/partes/csv?desde&hasta&atajo` | encargado | CSV con `;` como los otros: Fecha;Estado;Cerrado por;OTs;Gasto OTs;Gastos extra;Total;Ajustes posteriores. |
| PUT | `/api/sincronizacion/gastos-extra/{operacionId}` | encargado, capataz | Ventanilla sin señal: `{hechoEn?, concepto, monto}`; repetir el mismo `operacionId` no duplica (la idempotencia sale de `GastoExtra.operacionId`, único; no usa `OperacionSincronizada`). Mismo número de otra persona: 409. |

Errores con el formato de siempre `{estado, mensaje, errores}`. Permisos con `@PreAuthorize` y en `LOGIN_Y_ACCESOS_BACKEND.md` §9. Los cambios quedan en la auditoría (#49) si el mecanismo actual lo permite sin forzarlo.

## Pantallas (frontend)
- **`utils/permisos.js`** (EXISTENTE): vista `gastoDiario` para ENCARGADO y CAPATAZ; `puedeCerrarDia` (encargado) y `puedeCargarGastoExtra` (encargado, capataz).
- **`App.jsx`** (EXISTENTE): "Gasto del día" como **primera opción de `MAS`**, con ícono. Para el encargado, el total de hoy al lado (si es fácil; si complica el `MenuDesplegable`, sin el total).
- **NUEVA `pages/PaginaGastoDiario.jsx`**:
  - Encabezado: "‹ Viernes 12/12 ›" + estado ("Abierto" / "Cerrado a las 00:00 (automático)" / "Cerrado por Carlos a las 18:40").
  - Lista de OT del día: **cada fila pintada con el color de su tipo de trabajo** (reusar `aspectoDelTipo` / `PastillaTipoTrabajo` de #82, **no** la clase `.tipo-lugar`), con #, lugar, cuadrilla y gasto. Las tardías llevan la marca "Llegó después del cierre".
  - Lista de gastos extra (borde punteado, sin color de tipo) + botón "+ Gasto extra".
  - Total grande; si hay ajustes: "Al cerrar: $ X · Ajustes posteriores: +$ Y".
  - Botón "Cerrar el día" (solo el encargado y con el día abierto) → pop-up de confirmación (`createPortal` + `hooks/useDialogo.js`, nunca `window.confirm`).
  - Modo capataz: solo sus extras de hoy + "+ Gasto extra".
  - Se puede abrir con `params.fecha` (lo usa Reportes).
- **NUEVO `components/PopUpGastoExtra.jsx`**: concepto + monto, con `EncabezadoFormulario` (#80). Usar un color de formulario existente o uno nuevo con contraste medido (≥ 4.5:1) y anotarlo en `GUIA_ESTILOS.md`. Ejemplo en el campo: "Nafta del camión de residuos".
- **NUEVA `utils/gastoDiario.js`** (reglas puras + tests): textos del estado, fecha con flechas, formato de montos (reusar el formateador de pesos que ya exista), "Llegó después del cierre", ajustes.
- **API del front** (EXISTENTE, donde están las otras llamadas): funciones para los endpoints.
- **Sin señal** (`offline/`): el extra del capataz va a la cola como comanda nueva. Recordar que el service worker **concatena `datosCola.js`: sin imports ahí**.
- **`pages/PaginaOrdenes.jsx`** (EXISTENTE, Trabajos): botón **"Gasto de hoy $ 45.500"** en el encabezado, al lado de `acceso-programaciones`, **solo en la compu** (no se muestra hasta 760 px; usar `hooks/useEsCelular.js`). Lleva a la página.
- **NUEVA `components/SeccionPartesDiarios.jsx`** en `PaginaReportes.jsx` (EXISTENTE): días del período elegido (`SelectorPeriodo`), con estado, quién cerró, total y aviso de tardías; tocar un día abre la página con esa fecha; botón CSV.
- Ayuda (`utils/ayuda.js`), doc nuevo **`GASTO_DIARIO.md`** (raíz) y lista `diseno/gasto-diario/PRUEBA_MANUAL.md`.

## Pasos (un paso = un commit; rama `feature/gasto-diario` desde develop)
| # | Qué | Capa | Commit sugerido |
|---|---|---|---|
| 0 | Este plan en el repo + investigación de la zona horaria (anotada abajo) | docs | "Agrega el plan del gasto del día" |
| 1 | Modelos `CierreDiario`, `GastoExtra`, campo `finalizacionRecibidaEn` (y completarlo al finalizar por las dos vías), repositorios. Tests. | model, repository, service (finalizar), tests | "Guarda los cierres diarios, los gastos extra y cuándo llegó cada cierre de OT" |
| 2 | Servicio del día: cálculo, OT tardías, cierre manual, cierre automático perezoso (scheduler + arranque + pedidos). Tests (23:30/00:30, idempotencia, días sin movimiento, tardías). | service, config, tests | "Calcula el gasto del día y lo cierra a medianoche o a mano" |
| 3 | Controller, DTOs, permisos, extras y ventanilla sin señal. Tests `@WebMvcTest` (401/403 por rol, 409, 400). | dto, controller, config/security, tests | "Expone el gasto del día y los gastos extra por la API" |
| 4 | Partes diarios + CSV. Tests. | repository, service, controller, tests | "Lista los partes diarios y los exporta en CSV" |
| 5 | Front: reglas, API, permisos. Tests. | utils, api, tests | "Agrega las reglas del gasto del día en el front" |
| 6 | Front: página del encargado + opción en Más. | página, componentes, estilos | "Muestra la caja del día con las OT y los gastos extra" |
| 7 | Front: modo capataz, pop-up de gasto extra, cola sin señal. | componente, offline, tests | "Permite al capataz cargar gastos extra, también sin señal" |
| 8 | Front: botón "Gasto de hoy" en Trabajos (compu) + Partes diarios en Reportes. | páginas, componentes | "Agrega accesos al gasto del día en Trabajos y Reportes" |
| 9 | Ayuda, `GASTO_DIARIO.md`, `LOGIN_Y_ACCESOS_BACKEND.md` §9, `PRUEBA_MANUAL.md`. | docs | "Documenta el gasto del día" |

## Cosas a revisar
- **Antes de arrancar y antes de cerrar la rama:** mirar los PR abiertos y qué archivos comparten (sobre todo `App.jsx`, `PaginaOrdenes.jsx`, `PaginaReportes.jsx`, `permisos.js`, `OrdenTrabajoService`, `SincronizacionService`).
- **#83 todavía no está en develop** (quedó en `feature/historial-con-colores`). Esta rama no toca el mapa, así que no choca, pero conviene llevar #83 a develop primero.
- **El PR va contra `develop`** (no contra `main` ni contra otra rama de feature).
- Render: este cambio agrega tablas y una columna (las crea `ddl-auto=update`): después del deploy, mirar que el backend arranque. Y como el servidor se duerme, el primer pedido del día cierra los días pendientes: probarlo.
- Lucas: si toca Reportes, avisarle de la sección nueva.

## Notas de la investigación (paso 0, 12/12)
- **Zona horaria de las fechas:** todas las fechas de la OT (`fechaCreacion`, `fechaFinalizacion`, `recibidaEn`) son
  `LocalDateTime` (sin zona) **en la zona del servidor (la JVM)**. Se llenan con `LocalDateTime.now()` o, cuando viene
  una hora del celular (`hechoEn`, `terminadoEn`, que llegan como `OffsetDateTime` en ISO con `Z`), se convierten con
  `OrdenTrabajoService.enHoraDelServidor` (`atZoneSameInstant(ZoneId.systemDefault())`). **No están mezcladas en el
  código**: todo sale de la misma zona.
- **De dónde sale la zona del servidor:** de la variable de entorno `TZ`. `docker-compose.yml` y `DESPLIEGUE.md` §1
  (Render) la fijan en `America/Argentina/Buenos_Aires`. Si Render alguna vez corrió sin `TZ`, las OT de esa época
  estarían guardadas en UTC (no se puede saber desde el código).
- **Decisión:** `ZONA_FARO` decide **qué día es**; el rango `[00:00, 24:00)` de ese día en Argentina se **convierte a la
  zona del servidor** antes de consultar. Así el cálculo da bien con el servidor en Argentina o en UTC. La hora "ahora"
  se toma de un `Clock` (bean) para poder probar con relojes fijos. `cerradoEn` y `finalizacionRecibidaEn` se guardan
  en la zona del servidor, igual que las otras fechas, para que se puedan comparar entre sí.
- **Dónde se finaliza una OT:** en un solo método, `OrdenTrabajoService.cambiarEstado(...)`. Llegan ahí el
  `PATCH /api/ordenes-trabajo/{id}/estado` (sin `hechoEn`) y la ventanilla sin señal
  `PUT /api/sincronizacion/cambios-estado/{operacionId}` (`SincronizacionService` → `cambiarEstado(..., hechoEn)`).
  `fechaFinalizacion` = `terminadoEn` declarado, o `hechoEn`, o la hora del servidor. Ahí mismo se completa
  `finalizacionRecibidaEn` con la hora del servidor cuando el estado nuevo es de cierre y no es cancelación, y se
  vuelve a null si la OT sale de un estado de cierre (igual que `fechaFinalizacion`).
- **Cancelación:** `OrdenTrabajoService.esCancelacion` la reconoce por nombre (empieza con "cancel"); las consultas de
  Reportes usan `LOWER(nombre) <> 'cancelada'`. El gasto del día usa el criterio de `esCancelacion`.
- **Ya existe** `@EnableScheduling` (`config/MantenimientoConfig`) y un `@Scheduled` del motor de mantenimiento.
- **Auditoría (#49):** es un listener de Hibernate con una lista `ENTIDADES_AUDITADAS`
  (`config/AuditoriaHibernateEventListener`). Sumar `CierreDiario` y `GastoExtra` a esa lista alcanza.

## Estado
- 12/12: diseño decidido con Santino (mockups en el chat). Paso 0 hecho: investigación de la zona horaria anotada.
- 12/12: pasos 0 a 9 hechos en la rama `feature/gasto-diario`. Documentación en `GASTO_DIARIO.md` y lista de prueba en `diseno/gasto-diario/PRUEBA_MANUAL.md`.

### Qué cambió respecto del plan original
- **Ventanilla sin señal:** es `PUT /api/sincronizacion/gastos-extra/{operacionId}` (como las otras ventanillas); la idempotencia sale de `GastoExtra.operacionId`, no de `OperacionSincronizada`.
- **El encargado no usa el cuaderno sin señal:** carga con `POST /api/gasto-diario/extras` porque necesita elegir el día (el cuaderno guarda solo "hoy"). Solo el capataz carga sin señal.
- **El total al lado de "Gasto del día" en el menú Más no se puso:** complicaba el `MenuDesplegable`. El total de hoy se ve en el botón de Trabajos (solo en la compu).
- **Partes diarios en Reportes:** el CSV es un tercer botón junto a los otros dos, y la lista es un renglón por día (se apila en el celular), no una tabla.
- 12/12 (después de probar): Santino pidió el gasto de hoy en el mapa, debajo de Agregar lugar (solo encargado, solo compu).
- **Ayuda mínima desde el paso 6** (`utils/ayuda.js`, la pedía un test) y ampliada en el paso 9.
