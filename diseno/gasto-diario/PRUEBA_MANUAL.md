# Prueba manual del gasto del día

Rama `feature/gasto-diario` · plan en `diseno/gasto-diario/PLAN.md` · explicación en `GASTO_DIARIO.md`

Los tests cubren las reglas (textos, permisos, cola sin señal, cálculo del día), pero no dicen cómo se ve, si algo se
desborda ni si el cierre automático anda de verdad. Esta lista existe para eso.

Está ordenada por riesgo: **lo primero es lo que más daño hace si está mal** (plata mal sumada, un día mal cerrado).
Si falla algo de los primeros puntos, avisá y se arregla eso antes de seguir.

## Antes de empezar

Desde la raíz del proyecto:

```
docker compose up db rustfs backend
```

En otra terminal:

```
cd frontend
npm install
npm run dev
```

Abrí http://localhost:5173. Hacen falta tres cuentas: **encargado**, **capataz** y **mesa de entradas** (los usuarios y las claves
los tenés vos; no se escriben acá).

Para el celular: F12 → el ícono de celular/tablet → ancho **390px**. Para la compu: **1440px** o más. El corte es **760px**.

## Qué datos conviene tener

- Varias OT de **tipos distintos** (poda, pasto, bacheo...) **finalizadas hoy**, con gasto real, una con solo monto declarado y una **sin
  ningún monto**.
- Una OT **cancelada** hoy (no tiene que aparecer en la caja).
- Algunos **gastos extra** de hoy (por ejemplo "Nafta del camión de residuos").
- Un día de **ayer** o anterior con movimiento (para el cierre automático y los partes).

---

## Parte 1 · La plata (mirar primero)

### 1.1 El total suma bien
- [ ] Como **encargado**, Más → **Gasto del día**: el total es la suma de las OT de la lista **más** los gastos extra.
- [ ] La OT **sin monto** dice "Sin gasto informado" y suma $ 0.
- [ ] La OT **cancelada** no aparece.
- [ ] Una OT con gasto real y monto declarado distintos cuenta el **gasto real**.

### 1.2 Cerrar el día a mano
- [ ] Tocá **"Cerrar el día"**: sale un pop-up que dice cuánto se guarda y que lo que llegue después queda marcado. **Volver** o Escape lo cierra sin hacer nada.
- [ ] Confirmá: el estado pasa a "Cerrado por (tu nombre) a las (hora)" y el botón **desaparece**.
- [ ] Recargá la página: sigue cerrado.
- [ ] **409:** con dos pestañas abiertas en el mismo día, cerralo en una y tocá "Cerrar el día" en la otra: el pop-up muestra el mensaje "ya está cerrado" y no hace nada más.

### 1.3 Día cerrado + gasto nuevo = ajuste
- [ ] En el día ya cerrado, tocá **"+ Gasto extra"**: el pop-up avisa "Este día ya está cerrado: el gasto va a quedar como ajuste posterior".
- [ ] Guardalo: aparece con la marca **"Llegó después del cierre"**, el total sube y debajo dice **"Al cerrar: $ X · Ajustes posteriores: +$ Y"**.
- [ ] Borralo (tacho): el ajuste vuelve a 0 y el texto de ajustes **desaparece**.
- [ ] Un ajuste **negativo** (borrar un extra que estaba antes del cierre) se ve con el signo "−".

---

## Parte 2 · Encargado

### 2.1 La caja del día
- [ ] Más → **Gasto del día** es la **primera** opción del menú.
- [ ] Arriba dice "Hoy · (día de la semana) dd/mm" y el estado "Abierto".
- [ ] Las flechas **‹ ›** cambian de día; la flecha **›** está **deshabilitada** en hoy (no se va al futuro).
- [ ] Tocá las flechas rápido varias veces: queda el último día elegido, sin saltos ni datos mezclados.
- [ ] Un día pasado sin ningún movimiento dice **"Sin gastos"**.

### 2.2 Colores y marcas
- [ ] Cada OT tiene el **color de su tipo de trabajo** (el mismo que en Trabajos y en el historial), con el tipo escrito en la pastilla.
- [ ] Los gastos extra tienen **borde punteado** y **no** llevan color de tipo.
- [ ] La marca "Llegó después del cierre" se lee como **texto** (no solo color).

### 2.3 Cargar y borrar un gasto extra
- [ ] **"+ Gasto extra"** abre el pop-up con la franja naranja. El campo concepto muestra "Nafta del camión de residuos" como ejemplo.
- [ ] Guardar vacío: "El concepto es obligatorio" y "El monto es obligatorio", y el foco va al primer campo con error.
- [ ] Monto `0` y `-5`: "El monto tiene que ser mayor a 0". Monto `1,234`: pide hasta 2 decimales. Monto `1500,50`: lo acepta.
- [ ] Un concepto de 121 letras no se puede escribir (tope de 120).
- [ ] Guardá uno: aparece en la lista y el total sube.
- [ ] El tacho pide **confirmación** (no un cartel del navegador); al confirmar el gasto se va y el total baja.

### 2.4 Otras pantallas
- [ ] **Trabajos, en la compu:** al lado de "Ver programaciones" hay un botón **"Gasto de hoy $ (monto)"** con el mismo monto que el total de hoy. Al tocarlo abre el Gasto del día.
- [ ] **Trabajos, en el celular (390px):** el botón **no aparece**. Al achicar la ventana, desaparece; al agrandarla, vuelve.
- [ ] **Mapa, en la compu (más de 1050px), como encargado:** debajo de "Agregar lugar" hay un botón **"Gasto de hoy $ (monto)"**. Al tocarlo abre el Gasto del día. En la pestaña Luminarias queda debajo de "Modo noche", sin taparlo.
- [ ] **Mapa, en tablet o celular:** el botón **no aparece** y no queda ningún hueco. Con otro rol (capataz, mesa) tampoco aparece en el mapa.
- [ ] Con el backend apagado, Trabajos sigue funcionando y el botón queda **sin monto** (sin cartel de error).
- [ ] **Reportes → Partes diarios:** lista los días del período (del más nuevo al más viejo) con estado, cantidad de trabajos y total. Cambiá el período arriba: la lista se actualiza.
- [ ] Un período sin movimientos dice "No hay movimientos en este período."
- [ ] Un día con algo llegado tarde muestra "n llegó/llegaron después del cierre" y "Ajustes: ...".
- [ ] Tocar un día abre **Gasto del día en esa fecha**. Volvé a Reportes y tocá **otro** día: abre el nuevo (no se queda con el anterior).
- [ ] **"Partes diarios (CSV)"** baja un archivo que abre bien en Excel, con las columnas Fecha, Estado, Cerrado por, OTs, Gasto OTs, Gastos extra, Total y Ajustes posteriores.

---

## Parte 3 · Capataz

- [ ] Más → **Gasto del día** existe. Se abre en **modo carga**: título "Hoy · ...", **sin flechas**, sin lista de OT, sin total del día y sin "Cerrar el día".
- [ ] **"+ Gasto extra"** funciona igual que en el encargado, pero **no avisa de día cerrado** y siempre carga en hoy.
- [ ] Aparece en "Tus gastos extra de hoy" y abajo "Cargaste hoy: $ X" suma **solo los suyos**.
- [ ] El capataz borra un gasto **suyo** (con confirmación). Uno cargado por el encargado **no** lo ve en su lista.
- [ ] Si el encargado cierra el día, un gasto del capataz ya no se puede borrar: el pop-up muestra el mensaje del servidor (409).

### 3.1 Sin señal
- [ ] F12 → Network → **Offline** (o modo avión). Cargá un gasto extra y guardá.
- [ ] Dice "No hay señal: el gasto quedó guardado en este celular...". El contador de cambios de arriba marca **1 pendiente**.
- [ ] El gasto está en la lista con la marca **"Pendiente de enviar"** y **sin tacho**.
- [ ] Volvé a **Online**: se envía solo, la marca desaparece y el gasto queda en la lista con su tacho.
- [ ] En la sesión del **encargado**, ese gasto aparece **una sola vez** en el día.
- [ ] Cerrá y volvé a abrir la pestaña estando offline con un gasto pendiente: sigue ahí y se envía al volver la red.

---

## Parte 4 · Mesa de entradas

- [ ] **No** ve "Gasto del día" en Más.
- [ ] **No** ve el botón "Gasto de hoy" en Trabajos.

---

## Parte 5 · El cierre automático y lo que llega tarde

### 5.1 Cierre automático
- [ ] Dejá un día con movimiento **sin cerrar** (por ejemplo, ayer).
- [ ] Al día siguiente, **sin tocar nada más**, abrí Gasto del día y andá a ese día: dice **"Cerrado a las 00:00 (automático)"**.
- [ ] En **Reportes → Partes diarios**, ese día dice "Cerrado automático".
- [ ] Un día sin movimiento **no** se cierra: dice "Sin gastos".

### 5.2 Una OT que llega tarde
- [ ] Con un celular de **capataz** sin señal, finalizá una OT.
- [ ] Como encargado, **cerrá el día** (a mano).
- [ ] Volvé la señal en el celular: la OT se envía.
- [ ] En el día cerrado, la OT aparece con **"Llegó después del cierre"**, el total subió y dice "Al cerrar: ... · Ajustes posteriores: +$ ...".

### 5.3 La zona horaria
- [ ] Finalizá una OT a las **23:30** (hora de Argentina): cuenta en **ese** día.
- [ ] Finalizá otra a las **00:30**: cuenta en el día **siguiente**. (Si no podés esperar, usá la hora que se puede corregir en "¿Cuándo terminó el trabajo?" del pop-up de finalizar.)
- [ ] El estado "Cerrado a las 00:00" no cambia aunque el navegador tenga otra zona horaria.

---

## Parte 6 · Celular y accesibilidad

- [ ] A **390px** la caja del día se ve entera: nada se corta, los botones se tocan fácil y los pop-ups suben como hoja desde abajo.
- [ ] Con solo teclado: Tab llega a las flechas, "+ Gasto extra", los tachos y "Cerrar el día". En los pop-ups el foco **no se escapa** y Escape cierra.
- [ ] Un lector de pantalla lee "Total del día" con el monto, y las flechas como "Día anterior" y "Día siguiente".
- [ ] El "?" de la barra explica la pantalla, y **distinto** para encargado y capataz.

---

## Parte 7 · Después del deploy en Render

- [ ] El backend **arranca** (mirar el log: no tiene que haber errores de `cierres_diarios`, `gastos_extra` ni `finalizacion_recibida_en`).
- [ ] Existen las tablas `cierres_diarios` y `gastos_extra`, y la columna `finalizacion_recibida_en` en las OT (en Neon).
- [ ] El servidor dormido: el **primer pedido del día** cierra los días pendientes. Probalo dejando pasar la medianoche con el servidor dormido.
- [ ] Las OT finalizadas **antes** del deploy **no** aparecen como "Llegó después del cierre".
- [ ] Gasto del día, Trabajos (botón) y Reportes (partes) andan contra la nube.
