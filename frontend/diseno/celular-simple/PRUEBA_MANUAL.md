# Prueba a mano: FARO más simple en el celular

Se prueba al final, con el backend andando. Para el celular: F12 → modo dispositivo, **390 px**. Marcá cada casilla cuando ande.

## 1. Compu (1440 px), encargado y capataz
- [ ] Todo igual que antes: cabecera con nombre y "Cerrar sesión", "?", "+ Nuevo", buscador a la vista.
- [ ] Mapa con pestañas, botoncitos, "Ver como lista" y "Agregar lugar" como siempre.
- [ ] Mis tareas con el panel "Tu cuadrilla" y la copia sin señal con sus tres botones.
- [ ] Trabajos con el formulario abierto y la tabla de siempre (el desplegable de Estado no tiene "Abiertas").

## 2. Celular (390 px), encargado
- [ ] La cabecera mide 60 px: escudo + FARO, lupa, "+" y círculo con iniciales.
- [ ] Lupa → escribir "plaza" → elegir un resultado: va al mapa y el buscador se cierra. La "×" y Escape también lo cierran.
- [ ] Avatar → se ve nombre, rol, "Ayuda de esta pantalla" (abre la hoja) y "Cerrar sesión".
- [ ] "+" → "Marcar un lugar en el mapa": el mapa queda listo para tocar (una sola vez, sin repetirse).
- [ ] "+" → "Nueva orden de trabajo": abre Trabajos con el formulario abierto.
- [ ] Mapa: "Filtros (n)" abre la hoja con los botoncitos en varias filas; "Limpiar" y "Listo" andan; el número se actualiza.
- [ ] "Lista" muestra los lugares y "Ver mapa" vuelve. En Luminarias dice "Ver resumen".
- [ ] "Qué es cada color" abre la leyenda; "Ocultar colores" la cierra; al recargar queda como la dejaste.
- [ ] En Luminarias las casillas de "Mostrar en el mapa" siguen filtrando y "Modo noche" está en la fila de "Filtros".
- [ ] Las pestañas del mapa son finas pero se tocan bien (cada botón de 44 px).
- [ ] El zoom + / − está a la derecha y no tapa nada.
- [ ] "Agregar lugar" no aparece en el mapa (está en el "+").

## 3. Celular (390 px), capataz
- [ ] El mapa arranca en "Mis tareas" con las tareas numeradas.
- [ ] El número se lee bien en todas las prioridades, también en urgente (círculo blanco con borde del color).
- [ ] Abajo, "Tu próxima tarea · 1 de N": ‹ › recorre las tareas dando la vuelta.
- [ ] "Ver tarea" lleva a Mis tareas con esa tarea arriba.
- [ ] "Finalizar tarea" lleva a Mis tareas y abre el pop-up verde con esa orden.
- [ ] "Iniciar tarea" lleva a Mis tareas y la pasa a En curso **una sola vez** (no se repite al recargar ni al volver).
- [ ] "Todo el pueblo" muestra el mapa de siempre debajo del segmento: pestañas Luminarias y Calles, Filtros, Lista.
- [ ] Sin tareas abiertas: aparece "No tenés tareas abiertas" con "Ver todo el pueblo".
- [ ] El capataz no ve "+ Marcar un lugar en el mapa" ni "Agregar lugar".

## 4. Sin señal (F12 → Red → Sin conexión)
- [ ] Aviso "Sin señal · N guardados en el celular" (o "N cambios por enviar" si hay señal y quedan pendientes).
- [ ] Finalizar una tarea desde Mis tareas: queda en el cuaderno como siempre.
- [ ] El avatar muestra el puntito naranja con el número; el menú dice "N cambios sin enviar".
- [ ] Al volver la red se manda todo y el puntito desaparece.

## 5. Mis tareas (390 px)
- [ ] La primera tarea se ve sin deslizar.
- [ ] Título + "Cuadrilla Verde · 3 tareas · al día 10:42" y ⟳ actualiza.
- [ ] Copia sin señal en un renglón: Guardar/Actualizar y el ⋮ con Ver, Borrar y "¿Para qué sirve?".
- [ ] El capataz no ve el panel "Tu cuadrilla"; el encargado sí (con su selector).
- [ ] Cada tarea: "Ver en el mapa · Ficha · ⋯"; el ⋯ muestra otras opciones y comentarios.
- [ ] "Finalizar tarea" está en verde.

## 6. Trabajos (390 px)
- [ ] La lista se ve primero, con "Trabajos" y el botón "Nueva orden".
- [ ] "Nueva orden" abre el paso a paso; "Cerrar" lo pliega sin guardar; al crear una orden se pliega y vuelve a la lista con el mensaje.
- [ ] "+ Nueva OT acá" desde el mapa abre el formulario directo.
- [ ] Editar desde el ⋯ abre el formulario en "Revisar".
- [ ] Buscador y pastillas: Estado (con "Abiertas"), Prioridad (Alta) y Tipo (Poda); "Más filtros" con Origen, fechas y Lugar.
- [ ] Cada orden es una tarjeta con el color de su tipo, prioridad y estado escritos.
- [ ] "Asignar cuadrilla" lleva a Cuadrillas; "Pasar a …" cambia el estado.
- [ ] El ⋯ trae Editar, Comentarios y fotos, Ficha del lugar, Ver en el mapa, otros "Pasar a …" y, al final y en rojo, la cancelación (abre el pop-up rojo).
- [ ] Una orden creada sin señal dice "Nueva · Sin enviar" y no tiene acciones.
- [ ] "Ver programaciones": Más → Mantenimiento periódico, y dentro del formulario.

## 7. Tablet (761 a 1050 px)
- [ ] Cabecera como en la compu, mapa compacto (Filtros, Lista, leyenda plegada).
- [ ] "Agregar lugar" sigue en el mapa.
- [ ] El capataz ve "Mis tareas / Todo el pueblo" también acá.

## 8. Ayuda
- [ ] En el celular, avatar → "Ayuda de esta pantalla" muestra los textos del celular (Filtros, Lista, "Qué es cada color", "Tu próxima tarea" para el capataz, "Nueva orden").
- [ ] En la compu, el "?" sigue igual.

## 9. Teclado y contraste
- [ ] Tab, Enter, Escape y las flechas andan en los menús (avatar, ⋯, ⋮, pastillas) y la hoja de filtros devuelve el foco al cerrar.
- [ ] Iniciales sobre celeste (7,2:1) y número del puntito sobre naranja (4,6:1) se leen bien; el foco se ve.
- [ ] Ningún botón queda por debajo de 44 px.

## 10. Después del deploy
- [ ] Si no aparece lo nuevo, es el service worker: "Actualizar" o Anular registro (F12 → Application).
