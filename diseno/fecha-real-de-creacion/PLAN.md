# Plan · La fecha real de creación de una orden

Fecha: 09/12/2026 · rama `feature/fecha-real-de-creacion` · sale de `develop`

Viene de un comentario de un profesor en la exposición: cuando se crea una orden
sin señal, la fecha que queda guardada es la del momento en que volvió el
internet, no la del momento en que se cargó.

---

## 1. El problema

Hoy, una orden creada sin señal queda con la hora equivocada. Esto no es un
detalle estético: la fecha de creación es la base de "cuánto tardamos en
responder un reclamo". Si un vecino reclama a las 8 de la mañana en un barrio
sin señal y el dato queda con la hora 18, el municipio se mide a sí mismo mucho
mejor de lo que fue.

### Lo que descubrimos leyendo el código

La hora verdadera **ya existe, ya viaja y ya se guarda**. Lo único que falta es
usarla.

| Paso | Dónde | Qué pasa |
|---|---|---|
| El celular guarda la orden | `frontend/src/offline/datosCola.js:40` | Guarda `creadaEn` con la **hora real** |
| La manda al sincronizar | `frontend/src/offline/datosCola.js:137` | Envía `{ orden, hechoEn }` |
| El servidor la recibe | `backend/.../dto/AltaOrdenSinSenalDTO.java:19` | Tiene el campo `OffsetDateTime hechoEn` |
| El servidor la guarda | `backend/.../models/OperacionSincronizada.java:45` | La guarda, pero en el registro de sincronización |
| Crea la orden | `backend/.../services/SincronizacionService.java:199` | Llama a `crear(pedido.orden())` **sin la fecha** |
| Resultado | `backend/.../models/OrdenTrabajo.java:93` | `@PrePersist` le pone `LocalDateTime.now()` |

O sea: el dato bueno llega al servidor y se tira en el último paso.

### Dos señales de que esto quedó a medio hacer

- `OrdenTrabajo.java:94` dice `if (fechaCreacion == null)`. Si alguien le pone
  una fecha antes de guardar, **la respeta**. El `setFechaCreacion` existe
  (línea 146) y no lo llama ningún alta.
- Los comentarios **ya hacen esto**. `ComentarioService.java:249` tiene
  `horaValida()`: si la hora del celular viene vacía o en el futuro, usa la del
  servidor. `ComentarioOrden` guarda `hechoEn` y `recibidoEn` por separado.

Así que no estamos inventando nada: estamos haciendo que las órdenes se
comporten como ya se comportan los comentarios.

### Un síntoma que se puede ver

Mientras la orden espera sincronizar, el frontend muestra la fecha **correcta**
(`datosCola.js:229` usa `fechaCreacion: alta.creadaEn`). Cuando sincroniza, la
fecha **cambia** a la hora en que volvió el internet.

Se puede reproducir: crear una orden en modo avión, mirar la fecha, volver a
conectar y mirar de nuevo.

---

## 2. Por qué NO vamos a agregar un campo en el formulario

El profesor propuso un campo opcional donde el usuario escriba la hora. No lo
vamos a hacer, por cuatro razones:

1. Le pide al usuario algo que el celular ya sabe.
2. Un campo opcional en un formulario que se usa en la calle y apurado se deja
   vacío casi siempre, así que el dato seguiría mal en la mayoría de los casos.
3. Si algunos registros tienen hora escrita a mano y otros no, no se sabe
   cuáles creer. Hoy están todos mal de la misma forma, que es más fácil.
4. Un dedo que marca 08:00 en vez de 18:00 no se puede detectar.

**Hay un campo opcional que sí tendría sentido, y no es este**: *"¿cuándo te lo
reportaron?"*, que es distinto de *"¿cuándo cargaste esto?"*. El vecino llamó
ayer y el capataz lo carga hoy. Eso el sistema no lo puede adivinar. **Queda
afuera de este plan**: si el profesor se refería a eso, se discute aparte.

---

## 3. Qué NO cambia

- **El formulario de crear orden no cambia.** Ningún campo nuevo.
- **Las órdenes creadas con internet no cambian**: `hechoEn` solo existe en el
  camino sin señal.
- **El endpoint normal de crear orden no cambia**: `OrdenTrabajoRequestDTO`
  queda igual, sin fecha.
- **Los comentarios no se tocan.**
- **Las órdenes que ya están guardadas con la fecha mal quedan como están.**
  Rellenarlas es posible (el dato está en `OperacionSincronizada`, que tiene
  `ordenId`), pero es más riesgoso y queda para decidir aparte.
- La cola sin señal, la recurrencia, los tramos, el gasto real y las fotos: sin
  cambios.

---

## 4. Antes de tocar nada: la línea de base del backend

**Esto es lo primero y no se puede saltear.** En el trabajo de formularios
sabíamos que había 1 test que ya fallaba de antes, y eso nos salvó de confundir
un problema nuestro con uno heredado. Del backend **todavía no sabemos nada**.

```
cd backend
./mvnw test
```

Hay que anotar cuántos tests hay y cuáles fallan **antes** de escribir una línea
de Java. Si ya falla alguno, se anota acá y se deja como está.

Tests que ya existen y nos importan:
- `backend/src/test/java/com/faro/backend/services/SincronizacionServiceTest.java`
- `backend/src/test/java/com/faro/backend/controllers/SincronizacionControllerTest.java`
- `backend/src/test/java/com/faro/backend/services/ComentarioServiceTest.java` (el precedente)

---

## 5. Los pasos

Un paso = un commit.

### Paso 1 · Que la orden pueda nacer con una fecha

**`backend/src/main/java/com/faro/backend/services/OrdenTrabajoService.java`** (EXISTENTE)

Agregar una segunda forma de `crear` que acepte la hora del celular:

- `crear(OrdenTrabajoRequestDTO pedido)` se queda **igual** y pasa a delegar en
  la nueva con la hora vacía. Así nada de lo que ya funciona cambia.
- `crear(OrdenTrabajoRequestDTO pedido, OffsetDateTime hechoEn)` le pone la
  `fechaCreacion` a la orden **antes** de guardarla.

Dos cosas que hay que hacer bien, y son las que pueden salir mal:

**a) La validación de la hora.** Si la hora del celular viene vacía o en el
futuro, se usa la del servidor. Misma regla que `ComentarioService.horaValida`.

Decisión tomada: **se escribe la validación de nuevo acá**, en vez de sacar la
de `ComentarioService` a un lugar común. Son tres líneas, y mover código que ya
funciona es más riesgoso que repetirlo. Va con un comentario que apunte al
precedente.

**b) La zona horaria. Acá es donde vive el bug.** `hechoEn` es un
`OffsetDateTime` (trae el huso, por ejemplo `-03:00`) y `fechaCreacion` es un
`LocalDateTime` (sin huso). La conversión tiene que ser **al mismo instante**:

```java
hechoEn.atZoneSameInstant(ZoneId.systemDefault()).toLocalDateTime()
```

Si se usa `hechoEn.toLocalDateTime()` directo, se queda con la hora del celular
tal cual y **el dato queda corrido**: si el servidor trabaja en UTC y el celular
manda `-03:00`, la diferencia es de 3 horas. El resto de la aplicación usa
`LocalDateTime.now()`, que es la zona del servidor, así que hay que convertir a
esa misma zona para que todo sea comparable.

### Paso 2 · Usar la hora del celular al sincronizar

**`backend/src/main/java/com/faro/backend/services/SincronizacionService.java`** (EXISTENTE)

En la línea 199, pasar la hora: `ordenService.crear(pedido.orden(), pedido.hechoEn())`.

El `hechoEn` **sigue guardándose** en `OperacionSincronizada` como hasta ahora
(líneas 182 y 191). No se saca de ahí: queda en los dos lugares.

Después de este paso, **las pantallas que ya existen muestran la fecha correcta
sin tocar una línea de frontend**, porque `TablaOrdenes.jsx:103` ya muestra
`orden.fechaCreacion`.

### Paso 3 · Guardar también cuándo llegó

**`backend/src/main/java/com/faro/backend/models/OrdenTrabajo.java`** (EXISTENTE)
**`backend/src/main/java/com/faro/backend/dto/OrdenTrabajoDTO.java`** (EXISTENTE)

Campo nuevo `recibidaEn` (`LocalDateTime`), que lo pone el `@PrePersist` con la
hora del servidor. Es el espejo de `ComentarioOrden.recibidoEn`.

Para qué sirve: una vez que `fechaCreacion` tiene la hora real, se pierde la
posibilidad de saber que esa orden llegó tarde. Con los dos campos se puede
mostrar *"creada a las 8, sincronizada a las 18"*, que es información útil en sí
misma, y además permite detectar relojes mal puestos.

La columna la crea Hibernate solo, porque `application.properties:16` tiene
`ddl-auto=update`. **Hay que confirmarlo igual**: que arranque sin errores y que
las órdenes viejas queden con `recibidaEn` vacío sin romper nada.

**Este paso se puede dejar afuera** si queremos la PR más chica. Los pasos 1 y 2
ya arreglan el problema.

### Paso 4 · Tests del backend

**`backend/src/test/java/com/faro/backend/services/SincronizacionServiceTest.java`** (EXISTENTE, agregar)

- Un alta con `hechoEn` de ayer → la orden queda con **la fecha de ayer**.
- Un alta con `hechoEn` vacío → la orden queda con la hora del servidor.
- Un alta con `hechoEn` en el futuro → la orden queda con la hora del servidor
  (reloj del celular mal puesto).
- **El test de la zona horaria**: un `hechoEn` con huso `-03:00` tiene que
  quedar guardado en el mismo instante, no corrido. Este es el test que importa
  más, porque es el error más fácil de cometer y el más difícil de ver.
- Que el `hechoEn` **siga guardándose** en `OperacionSincronizada` (que no lo
  hayamos movido sin querer).

**`backend/src/test/java/com/faro/backend/services/OrdenTrabajoServiceTest.java`** (EXISTENTE, agregar)

- Que `crear(pedido)` sin fecha siga poniendo la hora del servidor, igual que
  siempre.

### Paso 5 · Mostrar las dos fechas (solo si hacemos el Paso 3)

**`frontend/src/components/TablaOrdenes.jsx`** (EXISTENTE)

La columna "Creada" no se toca: ya muestra el dato bueno.

Donde sí vale aclararlo es en la ficha de la orden: una línea chica que diga que
se cargó sin señal y a qué hora se sincronizó. **En la tabla no**, para no
llenarla de texto.

**Decisión abierta**: ver punto 7.

### Paso 6 · Documentación

**`frontend/PWA_SINCRONIZACION.md`** (EXISTENTE)

Explicar que la hora real de carga se conserva, que si el reloj del celular está
mal se usa la del servidor, y que quedan las dos fechas guardadas.

---

## 6. Prueba manual

Igual que en formularios, ordenada por riesgo.

### Lo que no se puede saltear

- [ ] Modo avión → crear una orden → **anotar la hora exacta** → volver a
      conectar → esperar que sincronice → la fecha de la orden tiene que ser
      **la hora anotada**, no la de ahora.
- [ ] Repetir dejando pasar un rato largo (media hora o más) entre crear y
      conectar. Así la diferencia es obvia y no se confunde con un redondeo.
- [ ] **Mover el reloj del celular adelante** unas horas, crear una orden sin
      señal y sincronizar: la fecha tiene que ser la del **servidor**, no la del
      futuro.
- [ ] Crear una orden **con** internet: la fecha tiene que ser la de ahora,
      igual que siempre.

### Que no se haya roto nada de lo de al lado

- [ ] Cerrar una orden sin señal sigue funcionando.
- [ ] Un comentario con fotos sin señal sigue funcionando y sigue mostrando su
      hora real.
- [ ] Los filtros "Creada desde / hasta" siguen filtrando bien.
- [ ] El orden por fecha en los listados sigue bien.
- [ ] La ficha histórica del lugar sigue mostrando "Orden creada" con su fecha.
- [ ] Los reportes de desvío siguen dando los mismos números para órdenes
      creadas con internet.

**Ojo con este último**: `CalculoDesvioService:26` usa `fechaCreacion` cuando no
hay fecha planificada. Si cambia la fecha de creación de una orden cargada sin
señal, **su desvío cambia**. Eso es correcto (antes estaba mal), pero conviene
saberlo para no asustarse si un número se mueve.

---

## 7. Decisiones que faltan

1. **¿Hacemos el Paso 3** (guardar también cuándo llegó) o dejamos la PR en lo
   mínimo? Mi recomendación: hacerlo. Sin eso perdés la información de que la
   orden llegó tarde.
2. **¿Mostramos "sincronizada a las X"** en algún lado, o arreglamos la fecha
   en silencio? Mi recomendación: mostrarlo solo en la ficha de la orden.
3. **¿Rellenamos las órdenes viejas** que ya están con la fecha mal? El dato
   está en `OperacionSincronizada`. Mi recomendación: **no por ahora**, y si se
   hace, en una PR aparte con su propia prueba.

---

## 8. Lo que queda afuera

- **Cuánto duró una orden.** Es el otro pedido del profesor. Ya verificamos que
  se puede calcular con datos que ya se guardan: `EventoOrden` registra cada
  cambio de estado con su fecha, y entre los estados por defecto está "En
  curso" (`InicializadorEstados.java:48`). Así que de "En curso" a
  `fechaFinalizacion` es el tiempo real de trabajo, sin pedirle horas a nadie.
  **Va en otra PR**, porque es una función nueva de reportes y no un arreglo de
  un dato mal guardado.
- El campo opcional *"¿cuándo te lo reportaron?"*, si es que era eso lo que el
  profesor pedía.
- Rellenar las órdenes viejas.

---

## 9. Diferencia importante con el trabajo de formularios

El de formularios fue **todo frontend** y con la regla de no tocar lógica.

**Este toca el backend y cambia cómo se guarda un dato.** Eso significa:

- Tests de Java, no solo de JavaScript.
- Hay que tener la línea de base del backend antes de empezar (punto 4).
- Un error acá no se ve en pantalla: se ve meses después, en un número de un
  reporte que nadie puede explicar. Por eso el test de la zona horaria.
