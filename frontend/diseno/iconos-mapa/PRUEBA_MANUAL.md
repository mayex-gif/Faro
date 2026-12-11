# Prueba manual de los íconos de OT en el mapa

Rama `feature/iconos-ot-mapa` · plan en `diseno/iconos-mapa/PLAN.md` · explicación en `MAPA_CALLES.md`

Los tests cubren las reglas (qué círculos, dónde van, el HTML escapado), pero no dicen cómo se ve ni si el click anda.
Esta lista existe para eso: hay que recorrerla en pantalla cada vez que se toque la capa de íconos del mapa.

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
Andá a **Mapa**. Los íconos se ven en las pestañas **Todo el pueblo** y **Calles**, con **zoom 16 o más**
(acercate con la rueda del mouse o con los botones + / -).

Para el celular: F12 → el ícono de celular/tablet → ancho **390px**. Para la compu: **1440px** o más.

## Qué datos conviene tener

Todas con órdenes **abiertas** (los íconos no muestran las cerradas):

- Un **lugar** (plaza o espacio verde) con **1 sola OT**.
- Un lugar con **2 OT del mismo tipo** (por ejemplo, 2 de Corte de pasto).
- Un lugar con **2 OT de tipos distintos** y prioridades distintas.
- Un lugar con **4 o más tipos distintos** (por ejemplo, 5: así el "+N" dice "+2").
- Una **calle con una OT con tramo** marcado en el mapa (que no sea el medio de la calle).
- Una calle con una OT **sin tramo** ("Toda la calle") y otra **"Por altura"**.
- Una calle con **dos OT en tramos distintos**.
- Una OT **cerrada** (finalizada o cancelada) en algún lugar.
- Una **luminaria** con OT abierta.
- Dos estados distintos entre las OT, para ver el borde en "Colorear por: Estado".

Si falta alguna, se arma desde Trabajos y desde "Nueva OT acá" en la ficha de la calle.

---

## Parte 1 · Lo que puede estar mal (mirar primero)

### 1.1 Tocar un ícono es tocar el lugar

**Qué hacer:** con zoom 16 o más, tocá un círculo de un lugar. Después pasá el mouse por encima de otro círculo.

**Qué deberías ver:**
- [ ] Se abre el panel **del mismo lugar** que tiene ese ícono (no otro).
- [ ] Al pasar el mouse sale el **mismo tooltip** que sale al pasar por el lugar o la calle.
- [ ] El tooltip queda **arriba** del círculo y no lo tapa.
- [ ] Lo mismo en una calle: tocar el ícono abre la ficha de esa calle.

**Por qué importa:** si el click abre otro lugar, o no abre nada, el ícono engaña a quien lo usa.

### 1.2 Mientras se agrega un lugar o se marca un tramo no hay íconos

**Qué hacer:** tocá **Agregar lugar** (o **Agregar calle**). Después, en una calle, **Nueva OT acá → Un tramo**.

**Qué deberías ver:**
- [ ] Mientras se agrega, **no hay ningún ícono** sobre el mapa.
- [ ] Tocar el mapa **encima de donde estaba un ícono** igual pone el pin.
- [ ] Al marcar el tramo, tampoco hay íconos, y los dos toques eligen el inicio y el fin.
- [ ] Al cancelar o terminar, **los íconos vuelven**.

**Por qué importa:** un click sobre un marcador de Leaflet no llega al mapa. Si el ícono estuviera ahí, se tragaría el
toque y no se podría elegir el punto.

### 1.3 Un lugar con 1 OT: ícono, relleno y borde

**Qué hacer:** mirá el círculo del lugar con 1 sola OT.

**Qué deberías ver:**
- [ ] El **ícono** es el del tipo de trabajo (pasto, poda, pintura, bacheo, limpieza, luminaria u otro).
- [ ] El **relleno** es el color fuerte de ese tipo (el de la franja de la fila en Trabajos) y el ícono es blanco.
- [ ] El **borde** es el color de la **prioridad** de la OT (el mismo de la leyenda).
- [ ] Cambiá a **Colorear por: Estado**: el borde pasa a ser el **color del estado** de la OT.
- [ ] Sin numerito (hay una sola OT).

**Por qué importa:** el borde tiene que decir lo mismo que el color del lugar. Si dice otra cosa, confunde.

### 1.4 Dos OT del mismo tipo: un círculo con "2"

**Qué deberías ver:**
- [ ] **Un solo** círculo del tipo, con un numerito **"2"** arriba a la derecha.
- [ ] El borde es el de la **más urgente** de las dos.

**Por qué importa:** si salieran dos círculos iguales, parecería que hay dos tipos distintos.

### 1.5 Dos OT de tipos distintos: dos círculos

**Qué deberías ver:**
- [ ] **Dos** círculos, uno al lado del otro.
- [ ] El **más urgente va primero** (a la izquierda).
- [ ] Cada uno tiene el borde de su propia prioridad.

### 1.6 Cuatro o más tipos: 3 círculos y "+N"

**Qué deberías ver:**
- [ ] Hay **3 círculos** de tipo y un cuarto círculo **gris** con **"+N"**.
- [ ] N es la cantidad de **tipos** que no entraron: con 5 tipos dice **"+2"**.
- [ ] Los 3 círculos son los de los tipos más urgentes.

**Por qué importa:** N cuenta tipos, no órdenes. Si hay 3 OT de un mismo tipo entre las que sobran, igual suma 1.

### 1.7 Una calle con tramo: el ícono va en el medio del tramo

**Qué hacer:** mirá una calle con una OT cuyo tramo es una parte de la calle (no el medio).

**Qué deberías ver:**
- [ ] El ícono está en el **medio del tramo marcado** (sobre la línea de color), **no** en el medio de la calle entera.
- [ ] El tramo y el borde del círculo tienen el **mismo color**.

### 1.8 Calle sin tramo o "por altura": el ícono va en el medio de la calle

**Qué deberías ver:**
- [ ] La OT de **toda la calle** tiene su ícono en el **medio de la calle**.
- [ ] La OT **por altura** también.
- [ ] Si una calle tiene las dos, van **juntas en una sola marca**.

### 1.9 Dos OT en tramos distintos de la misma calle: dos marcas

**Qué deberías ver:**
- [ ] **Dos marcas** separadas, cada una en el medio de su tramo.
- [ ] Cada marca lleva solo las OT de su tramo.

**Por qué importa:** si salieran juntas en el medio de la calle, no se sabría dónde está cada trabajo.

### 1.9b Un lugar guardado como un punto suelto

**Qué hacer:** buscá un lugar que no sea luminaria y esté guardado como un solo punto (en la base local, por ejemplo
"prueba historia" o "casa joel") con una OT abierta.

**Qué deberías ver:**
- [ ] Con zoom 16 o más, su ícono aparece **justo sobre el punto**, con todas sus OT en esa marca.
- [ ] Tocarlo abre el panel del lugar.
- [ ] Las **luminarias** siguen sin íconos.

### 1.10 Zoom 15 contra zoom 16

**Qué hacer:** alejate y acercate despacio, mirando el nivel de zoom.

**Qué deberías ver:**
- [ ] Con **zoom 15 o menos no hay ningún ícono**.
- [ ] Al pasar a **zoom 16 aparecen**; al volver a 15 desaparecen.
- [ ] Los lugares, calles y tramos se ven igual en los dos zooms (los íconos son una capa de más).

**Por qué importa:** de lejos los círculos de 30px se amontonan y tapan el mapa.

### 1.11 Pestaña Luminarias: sin íconos

**Qué deberías ver:**
- [ ] En **Luminarias** no hay círculos, ni con zoom 18.
- [ ] Los **postes** se ven igual que siempre (de lejos puntitos, de cerca postes).
- [ ] En **Todo el pueblo** y en **Calles**, una luminaria con OT abierta **no** tiene círculo.
- [ ] Al volver a Todo el pueblo o Calles, los íconos vuelven.

### 1.12 Solo OT abiertas

**Qué hacer:** mirá el lugar que tiene una OT cerrada (finalizada o cancelada).

**Qué deberías ver:**
- [ ] La OT **cerrada no suma**: ni círculo, ni número, ni "+N".
- [ ] Un lugar que **solo** tiene OT cerradas **no tiene ícono**.
- [ ] Al finalizar una OT abierta, su círculo **desaparece** (o baja el número) al actualizar.

**Por qué importa:** el ícono dice "hay trabajo pendiente". Uno cerrado mentiría.

---

## Parte 2 · Cómo se ve

### 2.1 Compu (1440px)

- [ ] Los círculos se leen bien: el **ícono** se distingue y el **borde de color** se ve.
- [ ] Tienen una **sombra suave** que los despega del mapa.
- [ ] El **numerito** no queda tapado por el círculo de al lado (si hay dos círculos juntos, el número del primero se ve entero).
- [ ] El **tooltip** sale arriba y **no tapa** el círculo.
- [ ] Los círculos no tapan la **leyenda** ni los botones del mapa.
- [ ] Mirá la **leyenda**: dice **"Ícono: tipo de trabajo · borde: prioridad (de cerca)"** y, con "Colorear por: Estado",
      **"… borde: estado (de cerca)"**.

**Por qué importa:** las medidas (30px, 4px de separación) están escritas a mano en CSS y en JS; si no coinciden, la
marca se descentra.

### 2.2 Celular (390px)

- [ ] Los círculos se **leen y se pueden tocar** con el dedo.
- [ ] Una marca con 3 círculos + "+N" **no se sale** de la pantalla ni tapa los botones.
- [ ] La **leyenda** flotante entra en el ancho, **no se sale** y el texto nuevo baja de renglón si no entra.
- [ ] No aparece scroll horizontal en la página.
- [ ] Con la ficha de un lugar abierta, la leyenda se oculta como antes (no cambió).

**Por qué importa:** el celular es donde más se usa el mapa, y la leyenda flota sobre él.

### 2.3 Teclado

**Qué hacer:** con el mapa visible y zoom 16 o más, apretá **Tab** varias veces.

- [ ] **Tab llega a los íconos** (después de los controles del mapa).
- [ ] El ícono enfocado tiene un **anillo de foco visible** (azul, alrededor de la marca).
- [ ] **Enter** abre el panel del lugar.
- [ ] El anillo **no aparece** cuando se toca con el mouse (solo con el teclado).

**Por qué importa:** sin esto, quien no usa mouse no puede abrir un lugar desde el ícono.

### 2.4 Lector de pantalla

**Qué hacer:** con NVDA, o sin él, F12 → inspeccionar un ícono.

- [ ] Cada marca tiene un texto oculto, por ejemplo **"Pintura, prioridad media; Corte de pasto, 2 órdenes"**.
- [ ] Con 1 OT de un tipo dice el tipo y la prioridad ("Bacheo, prioridad alta"); con varias, "Corte de pasto, 2 órdenes".
- [ ] En una marca con "+N", el texto nombra **todos** los tipos, también los que van en el "+N".
- [ ] Los círculos, el ícono, el número y el "+N" tienen `aria-hidden="true"` (no se leen dos veces).

**Por qué importa:** el círculo solo se entiende mirándolo. El texto oculto es lo único que le llega a quien no ve.

### 2.5 Un color por tipo

- [ ] Pasto verde, poda marrón, alumbrado amarillo, limpieza celeste, pintura violeta, bacheo gris, otro gris azulado
      (los mismos colores que en Trabajos y en la historia).
- [ ] Todos los íconos se ven (sin círculos vacíos).
- [ ] Una OT de tipo **desconocido o vacío** se ve como **"Otro"**.

---

## Si algo está mal

Anotá **en qué pestaña**, **con qué ancho** (390 o 1440), **con qué zoom**, **qué lugar u OT** (número de OT) y **qué
esperabas**. Con eso alcanza para arreglarlo sin adivinar.
