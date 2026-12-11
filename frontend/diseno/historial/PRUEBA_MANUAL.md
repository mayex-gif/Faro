# Prueba manual del historial con colores

Rama `feature/historial-con-colores` · plan en `diseno/historial/PLAN.md`

Los tests cubren las reglas (qué ícono, qué clase, qué datos), pero no dicen cómo se ve ni si algo se desborda.
Esta lista existe para eso: hay que recorrerla en pantalla cada vez que se toque la línea de tiempo.

Está ordenada por riesgo: **lo primero es lo que más daño hace si está mal**. Si falla algo de los primeros puntos,
avisá y se arregla eso antes de seguir.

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

Abrí http://localhost:5173 e ingresá como **encargado** (el usuario y la clave los tenés vos; no se escriben acá).
La historia se ve en **Infraestructura → Ficha** de un lugar, o en el mapa con "Ver toda la historia".

Para el celular: F12 → el ícono de celular/tablet → ancho **390px**. Para la compu: **1440px** o más.
El corte entre "celular" y "compu" es **760px**.

## Qué datos conviene tener

Un lugar (o varios) con órdenes de **tipos distintos** y estas situaciones:

- Una orden **finalizada** con gasto, con el monto declarado al crearla y el lugar funcionando.
- Una orden **finalizada** con el lugar que **sigue fuera de servicio**.
- Una orden **finalizada** con gasto **$ 0**.
- Una orden **cancelada**.
- Una orden **finalizada sin ningún dato** del cierre (sin gasto, sin casilla del lugar).
- Una orden **reabierta** y cerrada de nuevo.
- Una orden en curso, con cuadrilla asignada y reasignada.

Si falta alguna, se arma desde Trabajos: crear, asignar, finalizar o cancelar.

---

## Parte 1 · Lo que puede estar mal (mirar primero)

### 1.1 Cancelada nunca se ve como finalizada, ni al revés

**Qué hacer:** abrí la ficha de un lugar con una orden cancelada y otra finalizada.

**Qué deberías ver:**
- [ ] El evento de la **cancelada** tiene el círculo **rojo con ✕** y **no** tiene el bloque de 3 datos.
- [ ] El evento de la **finalizada** tiene el círculo **verde con ✓** y **nunca** el ✕ rojo.
- [ ] Ninguna tarjeta es verde fuerte ni roja: los fondos son clarititos.

**Por qué importa:** es información equivocada para el municipio. Se decide por el nombre del estado (empieza con
"cancel"): si alguien renombró "Cancelada", se vería como finalizada.

### 1.2 "Sigue fuera de servicio", nunca "Funciona"

**Qué hacer:** mirá la orden finalizada en la que el lugar quedó fuera de servicio.

**Qué deberías ver:**
- [ ] La celda **Lugar** dice **"Sigue fuera de servicio"**.
- [ ] En la finalizada con el lugar funcionando dice **"Funciona"**.

**Por qué importa:** decir "Funciona" de un lugar que no funciona manda a nadie a arreglarlo... o a no hacerlo.

### 1.3 El gasto: el cero y la diferencia

**Qué hacer:** mirá la celda **Gasto** de tres finalizaciones.

**Qué deberías ver:**
- [ ] Gasto **$ 0**: la celda **está** y dice "$ 0" (no desaparece).
- [ ] Gastó **más** que lo declarado: la nota dice "$ X más de lo declarado" y la cuenta cierra.
- [ ] Gastó **menos**: "$ X menos de lo declarado".
- [ ] Gastó **lo mismo**: "Igual a lo declarado".
- [ ] Sin monto declarado: el gasto va **sin nota**.

**Por qué importa:** es plata. Un cero que desaparece parece que no se cargó nada.

### 1.4 Nada de lo que se veía antes desapareció

**Qué deberías ver:**
- [ ] La **cancelación** y los cambios de estado comunes siguen mostrando su texto de cierre y su detalle
      ("De En curso a Finalizada", etc.).
- [ ] La finalización **sin datos** no muestra un bloque vacío ni celdas en blanco.
- [ ] Siguen apareciendo la hora, el título, "Orden cerrada" y "OT #12 · descripción".

**Por qué importa:** el cambio era solo de aspecto. Si falta algo, es una regresión.

### 1.5 El filtro Todos / Abiertos / Cerrados

**Qué hacer:** probá las tres opciones.

**Qué deberías ver:**
- [ ] **Cerrados** deja solo las órdenes con cierre (finalizadas y canceladas), con todos sus eventos.
- [ ] **Abiertos** deja las que no cerraron. **Todos** las muestra a todas.
- [ ] Los colores y marcas son los mismos en las tres vistas.

**Por qué importa:** no tenía que cambiar. Los colores no tocan la lógica del filtro.

### 1.6 Lector de pantalla

**Qué hacer:** con un lector de pantalla (NVDA), o sin él, F12 → inspeccionar un evento.

**Qué deberías ver:**
- [ ] Cada evento empieza con un texto oculto: "Orden creada,", "Cuadrilla asignada,", "Cuadrilla reasignada,",
      "Orden finalizada,", "Orden cancelada," o "Cambio de estado a ...,".
- [ ] El círculo con ícono y los íconos de las pastillas tienen `aria-hidden="true"` (no se leen).
- [ ] La pastilla se lee como texto ("Corte de pasto").

**Por qué importa:** el círculo solo se entiende mirándolo. El texto oculto es lo único que le llega a quien no ve.

---

## Parte 2 · Cómo se ve

### 2.1 Compu (1440px)

- [ ] El círculo blanco está **centrado sobre la línea vertical** y alineado con la **primera línea** del encabezado.
- [ ] Hay un aro blanco que lo despega de la línea (no la cruza).
- [ ] Las 3 celdas del cierre están **una al lado de la otra**.
- [ ] La franja de color de la izquierda es de 4px y el borde redondeado queda solo del lado derecho.

**Por qué importa:** la posición del círculo es un número a mano (`left: -45px`); un píxel de más se nota.

### 2.2 Celular (390px)

- [ ] La pastilla **baja de renglón** si no entra; no se sale de la tarjeta.
- [ ] Las celdas del cierre quedan **en 1 columna**, una debajo de otra.
- [ ] Un monto grande o un texto largo ("Sigue fuera de servicio") **no se sale** de la tarjeta.
- [ ] No aparece scroll horizontal en la página.
- [ ] El círculo sigue sobre la línea.

**Por qué importa:** el celular es donde más se mira esto.

### 2.3 Un color por tipo

**Qué hacer:** mirá órdenes de cada tipo.

- [ ] Corte de pasto verde, poda marrón, alumbrado amarillo, limpieza celeste, pintura violeta, bacheo gris,
      otro gris azulado.
- [ ] Cada una tiene su **pastilla** con ícono y nombre, y los íconos se ven (sin huecos vacíos).
- [ ] Una orden con tipo **desconocido o vacío** se ve como **"Otro"**.
- [ ] El texto de la pastilla se lee bien sobre blanco.

**Por qué importa:** si un nombre de ícono está mal escrito no da error: queda un hueco.

### 2.4 Una orden reabierta

**Qué hacer:** mirá una orden que se cerró, se reabrió y se cerró otra vez.

- [ ] **Solo el último cierre** tiene Trabajo/Espera.
- [ ] El cierre anterior no trae minutos (puede mostrar solo Lugar y Gasto, o ningún bloque).

**Por qué importa:** el backend solo calcula los tiempos del último cierre; ver minutos en el viejo sería un dato inventado.

---

## Parte 3 · El color del tipo en el resto de la app

### 3.1 Trabajos en compu (1440px)

- [ ] Cada fila tiene el **fondo de su tipo** y una **franja de 4px** a la izquierda de la primera celda.
- [ ] Entre fila y fila hay una **línea blanca** fina.
- [ ] Las pastillas de **Prioridad** y **Estado** son **blancas con borde fino**, con su texto de color y su punto; se leen bien.
- [ ] La pastilla del **Tipo** tiene ícono y nombre.
- [ ] Al pasar el mouse por una fila, **el color no cambia**.
- [ ] Los botones (Comentarios, Editar, Pasar a ...) se siguen viendo blancos y claros.

**Por qué importa:** es la pantalla donde más se mira la lista, y las pastillas tienen que leerse sobre los 7 colores.

### 3.2 Trabajos en celular (390px)

- [ ] La tabla **sigue deslizándose hacia los lados** dentro de su recuadro.
- [ ] No aparece scroll horizontal en la página ni nada se sale de la pantalla.
- [ ] La franja y el color se ven igual al deslizar.

**Por qué importa:** la tabla no se convierte en tarjetas; si algo la ensancha, rompe el celular.

### 3.3 La fila elegida

**Qué hacer:** tocá "Editar" en una orden.

- [ ] La fila lleva **2px azul oscuro arriba y abajo** y el texto **"En edición"**.
- [ ] El **fondo sigue siendo el del tipo** (no se vuelve celeste).
- [ ] Probá también con la **última fila** de la tabla: el borde de abajo se ve.

### 3.4 Mis tareas (el capataz)

- [ ] El **fondo** de cada tarjeta es el de su tipo.
- [ ] La **franja de la izquierda** sigue siendo la de la **prioridad**.
- [ ] Las pastillas de prioridad y estado son blancas; "Sin enviar" mantiene su borde punteado.
- [ ] "Otras opciones" y "Comentarios y fotos" se leen bien sobre el color; al abrir los comentarios nada queda raro.

### 3.5 Mantenimiento, Asignación, Reasignación y Cuadrillas

- [ ] Solo cambia la **pastilla del tipo** (de color, con ícono y nombre); las filas siguen blancas.
- [ ] En Cuadrillas, las pastillas de "Tareas que realiza" bajan de renglón si no entran.

### 3.6 Lo que NO cambia

- [ ] Los **tipos de lugar** (Ficha del lugar, Puntos) y los **roles** (Usuarios) **siguen con la cápsula gris** de siempre.

---

## Si algo está mal

Anotá **en qué pantalla**, **con qué ancho** (390 o 1440), **qué orden** (número de OT) y **qué esperabas**.
Con eso alcanza para arreglarlo sin adivinar.
