# Prueba manual del rediseño de formularios

Fecha: 09/12/2026 · rama `feature/formularios-nuevos`

**Nada de esto se probó en pantalla.** Pasaron el lint, el build y los 494 tests
(con la única falla que ya venía de antes, `formatearValorCampo`), pero eso no
dice nada de cómo se ve ni de si el teclado del celular tapa un botón. Esta
lista existe para eso.

Está ordenada por riesgo: **lo primero es lo que más probabilidades tiene de
estar mal**. Si algo de la primera parte falla, no hace falta seguir con el
resto: avisá y se arregla eso primero.

## Cómo arrancar

```
cd frontend
npm install
npm run dev
```

Para el celular: F12 → el ícono de celular/tablet → elegí un ancho de **390px**.
Para la compu: ventana completa, **1440px** o más.

El corte entre "celular" y "compu" es **760px**.

---

## Parte 1 · Lo que puede estar mal (mirar primero)

### 1.1 El botón de abajo en el celular

**Dónde:** Trabajos → Nueva orden, en 390px. Y también Finalizar un trabajo.

El botón principal de cada paso usa `position: sticky` para quedarse pegado
abajo. Eso se rompe si algún contenedor de arriba tiene `overflow`, y no pude
comprobarlo sin ver la pantalla.

- [ ] El botón se ve **sin tener que bajar** la pantalla.
- [ ] Al bajar y subir, el botón **se queda** abajo.
- [ ] Tocá el campo de descripción para que salga el teclado: **el botón no
      queda tapado** por el teclado.
- [ ] En un celular con muesca o barra de gestos abajo, el botón no queda
      debajo de la barra.

**Si esto está mal:** es el arreglo más importante y afecta dos pantallas.

### 1.2 Los íconos nuevos

**Dónde:** Trabajos → Nueva orden → las tarjetas de "Tipo de trabajo".

Dibujé 8 íconos nuevos a mano y **nunca los vi renderizados**: `poda`, `pasto`,
`pintura`, `bacheo`, `limpieza`, `otro`, `finalizar` y `atencion`.

- [ ] Los siete tipos de trabajo tienen un ícono que **se entiende**.
- [ ] Ninguna tarjeta tiene un **hueco vacío** donde debería ir el ícono.
- [ ] Los más dudosos son **poda**, **bacheo** y **pintura**: miralos con calma.

**Ojo:** si un nombre de ícono está mal escrito, no da error ni advertencia:
simplemente queda un cuadrado invisible. Un hueco significa nombre mal escrito.

### 1.3 Las dos columnas en la compu

**Dónde:** Nueva orden (1440px) y Finalizar un trabajo (1440px).

- [ ] **Nueva orden**: los cuatro bloques numerados se ven en dos columnas, sin
      que nada se desborde ni se pise.
- [ ] **Finalizar**: a la izquierda el estado del lugar y el gasto, a la derecha
      el comentario y las fotos.
- [ ] En Finalizar, cuando el lugar **no** está fuera de servicio no se pregunta
      por su estado: la columna izquierda queda con el gasto solo y **no** debe
      quedar un hueco raro ni una columna vacía.
- [ ] La ventana de Finalizar es más ancha que antes (unos 900px) y **sigue
      entrando en la pantalla**.

---

## Parte 2 · La prueba que no se puede saltear

Esta es la única de toda la lista que, si está mal, **corrompe datos**. El
resto son problemas de cómo se ve.

### 2.1 "El lugar quedó funcionando"

**Dónde:** Finalizar un trabajo de un lugar que esté **fuera de servicio** (por
ejemplo una luminaria apagada).

Antes era una casilla para marcar. Ahora son dos botones grandes. Por debajo, el
valor sigue siendo un booleano, y la traducción entre el texto del botón y el
booleano se hace en el componente. Si esa traducción está mal, elegir "No, sigue
con problemas" marcaría el lugar como **arreglado**, porque en JavaScript
`Boolean('no')` da `true`.

Las consecuencias en la calle: una luminaria que sigue apagada queda registrada
como arreglada, sale de la lista de pendientes y **nadie vuelve a revisarla**.

- [ ] Elegí **"No, sigue con problemas"** y finalizá.
- [ ] Después, buscá ese lugar: **tiene que seguir figurando "Fuera de
      servicio"**.
- [ ] Repetí con **"Sí, quedó bien"**: ahora sí tiene que pasar a "Funciona".
- [ ] Antes de confirmar, el resumen de abajo tiene que decir **"sigue con
      problemas"** cuando elegís el "No". Si dice "quedó funcionando", **pará
      todo y avisá**.

Hay un test que cubre esto (se llama `SEGURIDAD: ...`), pero el test cubre el
texto del resumen, no el camino completo hasta el backend. Por eso hay que
probarlo a mano.

---

## Parte 3 · Nueva orden

### 3.1 En la compu (1440px)

- [ ] La franja de arriba es **naranja**, con ícono y título.
- [ ] El texto sobre el naranja es **oscuro**, no blanco, y se lee bien.
- [ ] El tipo de trabajo y el origen son tarjetas; la prioridad muestra un
      **puntito de color** y su ayuda ("Cuando haya tiempo", "Hoy: hay riesgo
      para alguien").
- [ ] El lugar sigue siendo una lista para buscar, y una vez elegido se ve como
      una tarjeta con un botón **"Cambiar"**.
- [ ] Abajo dice **"Vas a crear: …"** y **cambia solo** a medida que elegís.
- [ ] Los campos obligatorios tienen su **asterisco** (tipo, origen, prioridad).
- [ ] El monto y "¿Se repite?" están guardados en **"Más opciones"**.
- [ ] Guardá con "Más opciones" cerrado y un monto mal escrito: la sección
      **se abre sola** y muestra el error.
- [ ] El botón principal es naranja y dice **"Crear la orden"**.
- [ ] Elegí un lugar que sea una **calle**: el tramo y el "entre calles" siguen
      funcionando igual que antes.

### 3.2 Con el teclado (sin mouse)

- [ ] Con Tab llegás a cada grupo de opciones, y adentro te movés con las
      **flechas**.
- [ ] El recuadro de foco se ve siempre, en todas las tarjetas.

### 3.3 En el celular (390px)

- [ ] Una pregunta por pantalla, con **barra de avance** arriba.
- [ ] En el **primer** paso **no** hay flecha de volver (no tendría a dónde ir),
      y el título **no se corre** de lugar por eso.
- [ ] Creando una orden nueva **no** hay X de cerrar; editando sí.
- [ ] La última pantalla es **"Revisar"** y se puede volver a cualquier paso.
- [ ] Guardá con un campo vacío: te lleva **al paso que tiene el error**.
- [ ] Estando en un paso del medio, apretá **Enter** dentro de un campo: tiene
      que **avanzar al paso siguiente**, no guardar la orden.
- [ ] Editá una orden que ya existe: abre directo en **"Revisar"**.

---

## Parte 4 · El resto de los formularios

### 4.1 Cancelar un trabajo

- [ ] Franja **roja**, con la descripción y el lugar debajo del título.
- [ ] El texto sobre el rojo es **blanco** y se lee bien.
- [ ] El botón dice **"Cancelar la orden"** (antes decía "Cancelar la OT").
- [ ] **Al abrir el pop-up, el foco va al título.** Apretá Tab enseguida: tiene
      que moverse **dentro** de la ventana, no por la página de atrás.
- [ ] **Escape** lo cierra.

### 4.2 Finalizar un trabajo

- [ ] Franja **verde** y botón **"Finalizar la orden"** (antes "Finalizar la OT").
- [ ] Al abrir, el foco va al título (igual que en Cancelar).
- [ ] Debajo del gasto hay dos pastillas: **lo declarado al crear** y la
      **diferencia**, y la diferencia cambia mientras escribís.
- [ ] Abajo dice **"Vas a cerrar: …"**.
- [ ] En el celular va de a un paso. Si el lugar **no** está fuera de servicio,
      son **2 pasos** y el contador dice "1 de 2".
- [ ] Las fotos siguen andando y el límite sigue siendo **5**.
- [ ] En el último paso del celular, con un gasto mal escrito, al finalizar te
      tiene que **volver al paso del gasto** para que veas el error.

### 4.3 Lugar nuevo desde el mapa

- [ ] Franja **cian**, con texto **oscuro** encima.
- [ ] La X de cerrar está en la franja, a la derecha, y **funciona**.
- [ ] "¿Qué querés registrar?" son tarjetas (si hay más de una opción).
- [ ] La antigüedad ("Nueva (LED)" / "Vieja") se ve como **pastillas**.
- [ ] **Importante:** registrá una luminaria **sin elegir la antigüedad** y
      dale guardar. Tiene que aparecer el error y el foco tiene que **saltar
      solo** a la opción "Nueva (LED)". Si el foco no se mueve, avisá: se rompió
      un `getElementById` y el usuario no se entera de qué le falta.

### 4.4 Lugares (Infraestructura)

- [ ] Franja cian y "Tipo de lugar" en tarjetas, con su **asterisco**.
- [ ] Editando un lugar aparece la etiqueta **"En edición"**.
- [ ] La antigüedad en pastillas. Guardá **sin elegirla**: el foco tiene que
      saltar solo a "Nueva (LED)", igual que en el mapa.

### 4.5 Usuarios

- [ ] Franja **azul oscuro**, con texto **blanco**.
- [ ] El rol se elige con **pastillas**, y **cada pastilla tiene su texto**. Si
      alguna sale **vacía**, se rompió la adaptación de la lista de roles.
- [ ] La cuadrilla sigue siendo una lista para elegir (no botones).
- [ ] Guardá sin elegir rol: aparece **un solo** mensaje de error, no dos.
- [ ] **Mirá la mezcla de colores:** la franja es azul oscuro, pero la pastilla
      elegida queda con tinte **naranja**, porque el componente de opciones solo
      tiene tres colores y este cae en el que viene por defecto. No está roto;
      decime si te molesta y le agrego el azul.

### 4.6 Programación (Mantenimiento)

- [ ] Franja **naranja**.
- [ ] Tipo de trabajo en tarjetas y prioridad con **puntito de color**.
- [ ] El lugar y la cuadrilla siguen siendo listas para elegir.
- [ ] El campo "Título" sigue funcionando y **recibe el foco al abrir**.
- [ ] Guardá sin completar: **un solo** mensaje por campo.

---

## Parte 5 · Lo que NO tenía que cambiar

Si algo de esto cambió, es un error.

- [ ] Lo que se manda al backend: ningún valor nuevo, ninguno con otro nombre.
- [ ] Las validaciones: los mismos mensajes que antes.
- [ ] El gasto real: sigue aceptando `8000` y `8000,50`, y sigue rechazando
      `8.000` (puntos de miles).
- [ ] La cola sin señal: cerrar un trabajo sin internet sigue guardándolo para
      después.
- [ ] La recurrencia, los tramos de calle y las fotos: igual que antes.
- [ ] Los permisos por rol: cada uno ve lo mismo que veía.

---

## Si algo está mal

Anotá **en qué pantalla**, **con qué ancho** (390 o 1440) y **qué esperabas**.
Con eso alcanza para arreglarlo sin tener que adivinar.
