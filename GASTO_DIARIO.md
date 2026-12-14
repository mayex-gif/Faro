# Gasto del día (Sprint 4 · caja diaria con cierre a las 00:00)

El intendente pidió, en la devolución de la demo, **saber cuánto se gastó en un día**. Ese número es la suma de dos cosas:

- el **gasto de las OT finalizadas ese día**, y
- los **gastos extra**: plata que se gastó ese día pero **no es de ninguna OT**. El ejemplo del intendente: la nafta del camión
  que pasó a buscar los desechos de varias OT.

Cada día tiene su "caja". Se **cierra sola a las 00:00** (hora de Argentina) o **a mano** con el botón "Cerrar el día".
Lo que se decidió y por qué está en [`diseno/gasto-diario/PLAN.md`](./diseno/gasto-diario/PLAN.md).

## 1. Qué suma

| Parte | Cuánto cuenta |
|---|---|
| **OT del día** | Las que se **finalizaron** ese día (hora de Argentina). Las **canceladas no aparecen**. De cada una cuenta lo mismo que Reportes: el **gasto real** y, si no se informó, el **monto aproximado**; si no tiene ninguno, la fila dice "Sin gasto informado" y suma $ 0. |
| **Gastos extra** | Todos los que se cargaron para ese día. Solo tienen **concepto** (hasta 120 caracteres) y **monto** (mayor a 0, hasta 2 decimales). |
| **Total** | OT + gastos extra. |

## 2. Quién puede qué

| Acción | Encargado | Capataz | Mesa de entradas |
|---|:-:|:-:|:-:|
| Ver la **caja del día** (OT, extras, total) y cambiar de día | ✓ | ✗ | ✗ |
| **Cerrar el día** a mano | ✓ | ✗ | ✗ |
| **Cargar un gasto extra** | ✓ (en el día que mira, aunque esté cerrado) | ✓ (siempre en hoy) | ✗ |
| Ver sus **gastos extra de hoy** | ✓ | ✓ | ✗ |
| **Borrar** un gasto extra | ✓ (cualquiera) | solo uno **suyo** y con el día **abierto** | ✗ |
| Ver los **partes diarios** (Reportes) y bajar el CSV | ✓ | ✗ | ✗ |
| Cargar un gasto extra **sin señal** | ✗ (ve el error y reintenta) | ✓ | ✗ |

Son los mismos permisos que valida el backend (403 para el resto): ver la tabla en
[`LOGIN_Y_ACCESOS_BACKEND.md` §9](./LOGIN_Y_ACCESOS_BACKEND.md#9-permisos-por-rol). En el front están en `frontend/src/utils/permisos.js`
(`puedeVer(usuario, 'gastoDiario')`, `puedeCerrarDia`, `puedeCargarGastoExtra`, `puedeVerCajaCompleta`).

## 3. El cierre

### Cierre manual
El encargado puede cerrar **hoy** o un día anterior que todavía no se cerró (nunca uno futuro: 400). Se guarda la forma `MANUAL`,
**quién** lo cerró y la **hora real**. Si ya estaba cerrado: **409**. **No hay "reabrir"** (no se pidió).

### Cierre automático "perezoso"
Un reloj del backend a las 00:00 **no alcanza**: en Render gratis el servidor **se duerme** y a medianoche puede estar dormido.
Por eso el cierre automático se dispara de **tres formas**, y cualquiera alcanza:

1. **A las 00:00** (`@Scheduled` con la zona de Argentina), si el servidor está despierto.
2. **Al arrancar** el backend.
3. **Al principio de cada pedido** a `/api/gasto-diario/**`.

Las tres llaman al mismo método (`GastoDiarioService.cerrarDiasPendientes`), que es **idempotente**: cierra los días **anteriores a hoy**
que **tuvieron movimiento** (OT o extras) y todavía no tienen cierre. Si dos pedidos intentan cerrar el mismo día a la vez, la fecha es
única en la base y el segundo no hace nada. Para no recorrer la historia en cada pedido, se acuerda de qué "hoy" ya revisó.
Si el cierre perezoso falla, el pedido del usuario **sigue igual** (se anota en el log y se reintenta en el próximo).

Detalles que importan:

- **`cerradoEn` siempre es las 00:00 del día siguiente**, aunque el cierre lo haya disparado un pedido a las 8:00. Así la pantalla dice
  "Cerrado a las 00:00 (automático)" y se sabe qué llegó antes y qué llegó después.
- Los días **sin movimiento no llevan fila**: se ven como **"Sin gastos"**.
- Un día viejo al que le **llega movimiento tarde** (sin cierre) se cierra solo la primera vez que se lo consulta.

### La foto de totales
Al cerrar se guarda cuánto sumaban las OT y los extras en ese momento (`totalOrdenesAlCerrar` y `totalExtrasAlCerrar`). La pantalla muestra
el **total actual**; si cambió, debajo dice "Al cerrar: $ X · Ajustes posteriores: +$ Y". El ajuste es **actual − al cerrar** y
**puede ser negativo** (por ejemplo, si el encargado borra un gasto extra de un día cerrado).

### Apagarlo
La propiedad `faro.gasto-diario.cierre-automatico.enabled` (variable de entorno **`FARO_GASTO_DIARIO_CIERRE_AUTOMATICO`**, por defecto `true`)
apaga el **reloj de medianoche y el cierre al arrancar** (`CierreDiarioScheduler`). Sirve, por ejemplo, para los tests. El cierre
que se dispara en cada pedido **sigue funcionando**: es parte del servicio.

## 4. Lo que llega después del cierre

Una OT finalizada **sin señal** puede llegar al servidor cuando su día ya se cerró. Lo mismo un gasto extra cargado sin señal.
Entran **a su día** (el de cuando se hicieron), el total se actualiza y quedan marcados **"Llegó después del cierre"**.

- Una **OT** es tardía si su día está cerrado y su finalización **se registró en el servidor después de `cerradoEn`**. Para saberlo se
  guarda `OrdenTrabajo.finalizacionRecibidaEn` (la hora del servidor al finalizar, por `PATCH /estado` o por la ventanilla sin señal).
  `recibidaEn` (#81) no sirve: es cuándo llegó el **alta** de la OT.
- Un **gasto extra** es tardío con el mismo criterio, usando su `creadoEn`.
- Las OT finalizadas **antes de este cambio** tienen `finalizacionRecibidaEn` vacío: **nunca se marcan tardías**.

## 5. La zona horaria

Resumen de las notas del plan (sección "Notas de la investigación"):

- Las fechas de las OT son `LocalDateTime` (sin zona) **en la zona del servidor**. Esa zona sale de la variable `TZ`, que
  `docker-compose.yml` y [`DESPLIEGUE.md`](./DESPLIEGUE.md) fijan en `America/Argentina/Buenos_Aires`.
- **`ZONA_FARO`** (`config/ZonaHorariaFaro`) decide **qué día es**. El rango `[00:00, 24:00)` de un día en Argentina se **convierte a la
  zona del servidor** antes de consultar, así que el cálculo da bien con el servidor en Argentina o en UTC.
- La hora "ahora" sale de un `Clock` (bean), para poder probar con relojes fijos. Una OT finalizada a las **23:30** es del día; una de las
  **00:30**, del día siguiente.
- En el front, "hoy" es `hoyEnArgentina()` (`utils/gastoDiario.js`): no depende de la zona del navegador.

## 6. Sin señal

Solo el **capataz** carga gastos extra sin señal. Funciona como una OT nueva: primero se intenta mandar y, si no hay señal o el servidor
falla, se anota en el **cuaderno del celular** con un número de comanda (`operacionId`, un UUID) y se envía solo cuando vuelve la red.

- Ventanilla: `PUT /api/sincronizacion/gastos-extra/{operacionId}` con `{hechoEn, concepto, monto}`. **Repetir el mismo número no duplica**
  (la idempotencia sale de `GastoExtra.operacionId`, único). Si ese número ya lo usó **otra persona**: 409.
- El día sale de `hechoEn` (hora de Argentina); si no viene o el reloj del celular está adelantado, es hoy. Si el día ya cerró, entra
  como tardío.
- Mientras espera, el gasto se ve en la lista del capataz con **"Pendiente de enviar"**. Si el servidor lo rechaza (400/409), queda en el
  cartel de "cambios para revisar".
- El **encargado no usa el cuaderno**: carga con `POST /api/gasto-diario/extras` porque necesita elegir el día, y el cuaderno guarda solo "hoy".
- El service worker **concatena** `datosCola.js`, así que ahí no puede haber `import`. Detalle de la cola en
  [`frontend/PWA_SINCRONIZACION.md`](./frontend/PWA_SINCRONIZACION.md).

## 7. La API

Todas bajo `/api/gasto-diario` (más la ventanilla de `/api/sincronizacion`). Errores con el formato de siempre `{estado, mensaje, errores}`.

| Método y ruta | Quién | Qué hace |
|---|---|---|
| `GET /api/gasto-diario?fecha=AAAA-MM-DD` | encargado | La caja del día (sin fecha = hoy): OT, extras, totales, `totalAlCerrar` y `ajustesPosteriores`. |
| `GET /api/gasto-diario/hoy/resumen` | encargado | `{total, cantidadOrdenes}` de hoy (botón "Gasto de hoy"). |
| `GET /api/gasto-diario/mis-extras` | encargado, capataz | Los gastos extra que cargó quien pregunta, de hoy. |
| `POST /api/gasto-diario/extras` | encargado, capataz | Carga un gasto `{concepto, monto, fecha?}` (la fecha solo la usa el encargado; no puede ser futura). 201. |
| `DELETE /api/gasto-diario/extras/{id}` | encargado, capataz | Borra un gasto (el capataz, solo uno suyo y con el día abierto: si no, 403 o 409). 204. |
| `POST /api/gasto-diario/{fecha}/cerrar` | encargado | Cierre manual. 409 si ya está cerrado; 400 si la fecha es futura. |
| `GET /api/gasto-diario/partes?desde&hasta&atajo` | encargado | Los días con movimiento o cierre del período (como Reportes: `desde`/`hasta` o `atajo` HOY, SEMANA, MES, AÑO). Máximo 366 días. |
| `GET /api/gasto-diario/partes/csv?desde&hasta&atajo` | encargado | El mismo período en CSV con `;`: Fecha, Estado, Cerrado por, OTs, Gasto OTs, Gastos extra, Total, Ajustes posteriores. |
| `PUT /api/sincronizacion/gastos-extra/{operacionId}` | encargado, capataz | Gasto cargado sin señal (sección 6). |

La tabla completa de permisos por rol está en [`LOGIN_Y_ACCESOS_BACKEND.md` §9](./LOGIN_Y_ACCESOS_BACKEND.md#9-permisos-por-rol).

## 8. Las pantallas

- **Más → Gasto del día** (primera opción del menú, también desde el celular): la caja del día del encargado. Arriba "‹ Viernes 12/12 ›" con
  flechas y el estado; las OT del día **pintadas con el color de su tipo de trabajo**; los gastos extra con **borde punteado**; el
  **total grande**; los ajustes si hay; y "Cerrar el día" (con pop-up de confirmación). Para el capataz es otra vista: solo sus extras de hoy y
  "+ Gasto extra". Se puede abrir con una fecha (lo usa Reportes).
- **Trabajos** (solo el encargado y **solo en la compu**, desde 760 px): botón **"Gasto de hoy $ 45.500"** al lado de "Ver programaciones".
- **Mapa** (solo el encargado y **solo en la compu**, desde 1051 px; en celular y tablet no aparece): el mismo botón **"Gasto de hoy $ 45.500"**
  flotando a la derecha, **debajo de "Agregar lugar"** (en la pestaña Luminarias, debajo de "Modo noche"). Lleva a Gasto del día.
- **Reportes → Partes diarios**: los días del período elegido, con su estado, total, aviso de tardías y ajustes. Tocar un día abre su caja.
  El botón **"Partes diarios (CSV)"** baja el archivo.
- Ayuda con el "?" de cada pantalla (`frontend/src/utils/ayuda.js`).

## 9. Cosas a tener en cuenta

- **Después del deploy en Render**: mirar que el backend **arranque** y que se hayan creado (`ddl-auto=update`) las tablas
  **`cierres_diarios`** y **`gastos_extra`** y la columna **`finalizacion_recibida_en`** de las OT. Como el servidor se duerme, el primer pedido del
  día cierra los días pendientes: probarlo.
- **No hay "reabrir"** un día cerrado.
- Las OT finalizadas **antes de este cambio** nunca se marcan "Llegó después del cierre".
- Los campos nuevos no usan enums (`forma` es texto) y las columnas nuevas de tablas con datos son **nullable**: son trampas conocidas de
  Hibernate y Postgres.
- El monto del gasto extra se escribe con coma decimal argentina (`8000,50`); sin puntos de miles.

Lista para probar a mano: [`diseno/gasto-diario/PRUEBA_MANUAL.md`](./diseno/gasto-diario/PRUEBA_MANUAL.md).
