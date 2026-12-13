// Ayuda en línea de FARO: lo que muestra el botón "?" de cada pantalla.
// Una entrada por pantalla (la misma clave que usa App.jsx), más "login" para la pantalla de ingreso.
// Es la fuente única del contenido: el manual de usuario en PDF parte de este mismo texto.
//
// Cada entrada:
//   titulo   nombre de la pantalla, como figura en el menú
//   resumen  para qué sirve, en una o dos oraciones
//   secciones [{ titulo, items }] — cada item es un texto o { texto, roles } si solo aplica a algunos roles
//   consejo  (opcional) un tip para el día a día
// Si un item tiene "roles", solo lo ve quien tiene uno de esos roles (ayudaPara lo filtra).
// Al cambiar una pantalla (un botón nuevo, un nombre distinto), actualizá también su ayuda acá.

const ENCARGADO = 'ENCARGADO_CORRALON'
const MESA = 'MESA_ENTRADAS'
const CAPATAZ = 'CAPATAZ_CUADRILLA'

export const AYUDA = {
  login: {
    titulo: 'Iniciar sesión',
    resumen: 'Es la puerta de entrada a FARO. Cada persona entra con la cuenta que le dio el municipio.',
    secciones: [
      {
        titulo: 'Qué tenés que hacer',
        items: [
          'Escribí tu correo electrónico y tu contraseña, y tocá "Iniciar sesión".',
          'Con "Mostrar" ves la contraseña que escribiste, para revisar que esté bien. "Ocultar" la vuelve a tapar.',
          'Al entrar, FARO te lleva a la pantalla de tu rol: el capataz va directo a "Mis tareas"; el resto, al Mapa.',
          'Con la luna de arriba a la derecha pasás a modo oscuro, y con el sol volvés al claro. En el celular, ya adentro de FARO, está en el círculo con tus iniciales. Queda guardado en ese equipo.',
          'Para salir, tocá "Cerrar sesión". En la compu está arriba a la derecha; en el celular, dentro del círculo con tus iniciales.',
        ],
      },
      {
        titulo: 'Si algo no anda',
        items: [
          'Si no tenés cuenta, pedila al encargado del corralón o a mesa de entradas.',
          'Si te olvidaste la contraseña, pedí que te la restablezcan desde la pantalla Usuarios (botón "Clave").',
          'Si aparece "Hay cambios guardados en este celular", son cosas que hiciste sin señal: se envían solas cuando vuelvas a entrar.',
        ],
      },
    ],
  },

  mapa: {
    titulo: 'Mapa',
    resumen: 'La pantalla principal de FARO. Muestra en el mapa del pueblo los lugares (luminarias, plazas y espacios verdes, y las calles con trabajos) y los trabajos que tienen abiertos. La pestaña Luminarias muestra solo el alumbrado público y cómo está; la pestaña Calles, todas las calles y sus trabajos.',
    secciones: [
      {
        titulo: 'Qué ves',
        items: [
          'En la compu: a la izquierda la lista de lugares, en el centro el mapa y, a la derecha, la ficha del lugar que elegiste.',
          'En el celular el mapa ocupa casi toda la pantalla. Con "Lista" (en Luminarias, "Ver resumen") ves los lugares en una lista y con "Ver mapa" volvés.',
          'En el celular, la leyenda de colores está plegada en "Qué es cada color": tocala para abrirla y "Ocultar colores" para cerrarla. FARO se acuerda de cómo la dejaste.',
          { texto: 'En el celular, arriba del mapa ves "Mis tareas" y "Todo el pueblo". En "Mis tareas" el mapa muestra solo los lugares de tus tareas, con su número (1, 2, 3…, la más urgente primero); abajo, "Tu próxima tarea" con ‹ › para pasar a la siguiente. "Todo el pueblo" es el mapa de siempre.', roles: [CAPATAZ] },
          { texto: 'En "Tu próxima tarea", "Ver tarea" te lleva a Mis tareas con esa tarea arriba. El botón "Iniciar tarea" o "Finalizar tarea" te lleva ahí también: la acción se hace en Mis tareas, una sola vez. Si no hay señal, arriba dice "Sin señal" y cuántos cambios hay guardados en el celular.', roles: [CAPATAZ] },
          'Cada marca es un lugar. Su color indica la prioridad del trabajo más urgente: cuanto más urgente, más grande es la marca. La leyenda dice qué significa cada color.',
          'En "Colorear por" podés cambiar a "Estado" para que el color muestre en qué estado está cada trabajo.',
          'En "Todo el pueblo" una calle aparece solo si tiene trabajos abiertos, y se pinta solo el tramo donde se trabaja (o toda la calle si el trabajo es de toda la calle). Todas las calles están en la pestaña Calles. Lo mismo con las luminarias: en "Todo el pueblo" se ven solo las que tienen trabajos abiertos; todas están en la pestaña Luminarias.',
        ],
      },
      {
        titulo: 'Qué podés hacer',
        items: [
          'Tocá un lugar (en el mapa o en la lista) para ver su ficha: estado, trabajos abiertos e historia. "Ver toda la historia" abre la Ficha histórica completa.',
          'Usá los botoncitos "Con trabajos abiertos", "Luminarias", "Otros lugares" y "Calles" para ver solo esos lugares. Si no prendés ningún tipo, se ven todos. En el celular están en "Filtros (n)" (n es cuántos prendiste): tocalo, elegí y cerrá con "Listo"; "Limpiar" los apaga todos.',
          'En "Más filtros" podés buscar por estado, prioridad, tipo de trabajo, origen, lugar y fechas. También podés hacer que la lista muestre solo lo que se ve en el mapa.',
          'Con el buscador de arriba encontrás un lugar, una calle o un trabajo escribiendo al menos 2 letras. En el celular, tocá la lupa de la cabecera; la "×" (o Escape) lo cierra.',
          { texto: '"Nueva OT acá" crea una orden de trabajo para ese lugar, con el lugar ya elegido.', roles: [ENCARGADO, MESA] },
          { texto: 'En la ficha, los trabajos que esperan cuadrilla se pueden asignar ahí mismo: elegí la cuadrilla y tocá "Asignar".', roles: [ENCARGADO] },
          { texto: '"Agregar lugar" (en el celular, "+" → "Marcar un lugar en el mapa"): elegí qué es (Lugar, Calle o Luminaria), tocá el mapa para marcarlo, completá el nombre y tocá "Registrar lugar". Un lugar (plaza, espacio verde) se marca con su contorno; una calle, con varios puntos siguiendo su recorrido. Si elegís Luminaria, el mapa pasa a la pestaña Luminarias. En una tablet, "Agregar lugar" sigue en el mapa.', roles: [ENCARGADO, MESA] },
        ],
      },
      {
        titulo: 'Pestaña Luminarias',
        items: [
          'Arriba del mapa, "Luminarias" muestra solo el alumbrado público: se ve cómo está cada luminaria. De lejos cada una es un puntito del color de su estado (borde naranja = vieja); acercate (con + o los dedos) y se ven los postes. "Todo el pueblo" vuelve al mapa de siempre.',
          'Poste verde con la lámpara prendida: funciona. Rojo con una ✕: apagada y sin OT. Amarillo con una llave: en arreglo (tiene una OT abierta). Poste "fantasma" con la base punteada: luminaria a futuro (planificada, todavía no se puso).',
          'La lámpara dice si es nueva o vieja: blanca (tipo LED) = nueva, naranja = vieja. Amarilla = todavía no se marcó. El color de abajo sigue siendo el del estado.',
          'A la izquierda (en el celular, "Ver resumen"): qué porcentaje del alumbrado instalado funciona, cuántas hay de cada estado y las listas de apagadas, en arreglo y a futuro.',
          'En "Mostrar en el mapa" destildá un estado para sacarlo del mapa (por ejemplo, dejá solo las apagadas). Abajo, "Nuevas" y "Viejas" hacen lo mismo con la antigüedad, y se combinan: por ejemplo, solo las apagadas que son viejas. Los números no cambian.',
          '"Modo noche" oscurece el mapa y hace que las luminarias que funcionan tiren luz: así se ve rápido dónde falta. En el celular está en la fila de "Filtros" y "Ver resumen".',
          { texto: 'Tocá una luminaria y, en su ficha, cambiala entre "Funciona" y "Apagada". Si está apagada, "Crear OT de arreglo" abre la orden con el tipo Alumbrado. Al finalizar esa OT, dejá marcado "El lugar quedó funcionando" y la luminaria vuelve a "Funciona".', roles: [ENCARGADO] },
          { texto: 'En la ficha, "Nueva o vieja" dice cuál es. "Marcar como vieja" (o "como nueva") la cambia: te pide confirmación por si te equivocaste, y se puede volver a cambiar.', roles: [ENCARGADO] },
          { texto: '"Agregar luminaria a futuro" (sección "A futuro") carga una luminaria que planificó el intendente. No se le pueden asignar OT; cuando la pongan, en su ficha tocá "Marcar como instalada" y queda funcionando (y marcada como nueva).', roles: [ENCARGADO] },
          { texto: '"Agregar luminaria" (en el celular, "+" → "Marcar un lugar en el mapa" y elegí Luminaria): tocá el mapa donde está, completá el nombre, elegí si es nueva o vieja (es obligatorio) y registrala. Las luminarias a futuro las carga el encargado.', roles: [MESA] },
          { texto: '"Agregar luminaria" (en el celular, "+" → "Marcar un lugar en el mapa" y elegí Luminaria): tocá el mapa donde está, completá el nombre, elegí si es nueva o vieja (es obligatorio) y registrala.', roles: [ENCARGADO] },
        ],
      },
      {
        titulo: 'Pestaña Calles',
        items: [
          'Arriba del mapa, "Calles" muestra todas las calles del pueblo en gris, con un borde blanco. Encima, de color, el tramo de cada trabajo abierto: el color es el de su prioridad (o su estado) y el más urgente queda arriba.',
          'A la izquierda (en el celular, "Lista"): cuántas calles tienen trabajos abiertos, la lista de las que tienen (las más urgentes arriba, con dónde es el trabajo: "entre Catamarca y La Rioja") y la de las que no. Con "Buscar una calle" la encontrás escribiendo parte del nombre, con o sin tildes.',
          'En la ficha de una calle, cada trabajo dice en qué parte de la calle es: el tramo, entre qué calles, la altura o "Toda la calle".',
          'Las calles del pueblo ya vienen cargadas (se tomaron de OpenStreetMap): no hace falta dibujarlas una por una.',
          { texto: 'Tocá una calle para ver su ficha y "Nueva OT acá" para crearle una orden (por ejemplo, un bacheo). Primero te pregunta "¿Dónde es el trabajo?": "Toda la calle" o "Un tramo". "Volver al mapa" te trae de nuevo a esta pestaña.', roles: [ENCARGADO, MESA] },
          { texto: '"Un tramo": la calle queda resaltada y las esquinas llevan el nombre de la calle que cruza. Tocá en la calle dónde empieza el trabajo y dónde termina (puede ser en la mitad de una cuadra; si tocás cerca de una esquina, se pega a ella). El tramo se ve en naranja. "Deshacer" borra el último toque, "Elegir otra vez" los borra todos y Escape cancela. "Seguir" abre la orden con el tramo y las calles que lo limitan ya cargados.', roles: [ENCARGADO, MESA] },
          { texto: '"Agregar calle": tocá varios puntos siguiendo el recorrido de la calle y registrala. Sirve para calles nuevas o que no estaban en la carga inicial.', roles: [ENCARGADO, MESA] },
        ],
      },
    ],
    consejo: 'Si no aparece un lugar que buscás, puede que un filtro lo esté escondiendo: apagá los botoncitos (en el celular, "Limpiar" dentro de "Filtros") o limpiá "Más filtros".',
  },

  ordenes: {
    titulo: 'Trabajos',
    resumen: 'Acá se registran las órdenes de trabajo (OT): qué hay que hacer, dónde, de dónde surge y qué tan urgente es. También se sigue en qué estado está cada una.',
    secciones: [
      {
        titulo: 'Registrar una orden',
        items: [
          'En el celular, la pantalla se llama "Trabajos" y el formulario está plegado: tocá "Nueva orden" para abrirlo (también se abre desde el "+" de la cabecera, desde el mapa o al editar). Al guardar se pliega solo y volvés a la lista; con "Cerrar" lo plegás sin guardar.',
          'Completá la descripción (qué hay que hacer, hasta 500 letras), el tipo de trabajo, el origen (reclamo vecinal, plan de mantenimiento u orden directa), el lugar y la prioridad.',
          'Si el lugar es una calle, en "Ubicación dentro de la calle" elegí dónde es: "Toda la calle"; "Entre calles" (solo aparecen las calles que la cruzan, y con las dos se marca el tramo en el mapa); "Por altura"; o "Tramo marcado", si lo marcaste en el mapa (ahí solo se ofrecen las calles que lo limitan, y "Usar toda la calle" lo saca).',
          'Tocá "Registrar orden". La orden queda pendiente de asignar a una cuadrilla.',
          { texto: 'Si el trabajo se repite (por ejemplo, cortar el pasto cada 15 días), marcá "Sí, programar este trabajo" y elegí cada cuánto. FARO va a crear las órdenes solo, en cada fecha.', roles: [ENCARGADO] },
        ],
      },
      {
        titulo: 'Consultar las órdenes',
        items: [
          'La lista "Órdenes registradas" va de la más reciente a la más antigua. En el celular cada orden es una tarjeta, pintada con el color de su tipo de trabajo, con todos sus datos a la vista.',
          'En el celular, el buscador y las pastillas "Estado" (con "Abiertas": todas las que todavía no terminaron), "Prioridad" y "Tipo" filtran la lista; "Más filtros" suma origen, fechas y lugar.',
          'En el celular, el botón de la tarjeta es la acción que sigue ("Asignar cuadrilla" o "Pasar a …") y el "⋯" abre el resto: Editar, Comentarios y fotos, Ficha del lugar, Ver en el mapa y, al final en rojo, Cancelar.',
          'En "Buscar y filtrar órdenes" podés buscar por descripción, lugar o número, y filtrar por estado, prioridad, tipo, origen, lugar y fechas de creación.',
          '"Comentarios" abre lo que se fue contando del trabajo, con fotos. Ahí también podés sumar un comentario (hasta 5 fotos por comentario).',
          'En las órdenes finalizadas, debajo del estado se ve cuánto se gastó en total y, entre paréntesis, la diferencia con lo declarado al crearlas (ej: "Gastado $ 15.000 (−$ 5.000)").',
        ],
      },
      {
        titulo: 'Modificar una orden',
        roles: [ENCARGADO],
        items: [
          { texto: '"Editar" carga la orden en el formulario de arriba para corregir sus datos. Después tocá "Guardar cambios". Si la orden es en un tramo de calle, el tramo se mantiene mientras no cambies la ubicación.', roles: [ENCARGADO] },
          { texto: 'Los botones "Pasar a…" cambian el estado de la orden. Finalizada y Cancelada no tienen vuelta atrás: después la orden ya no se puede modificar.', roles: [ENCARGADO] },
          { texto: '"Pasar a Finalizada" abre una ventana para contar cómo quedó el trabajo. Todo es opcional: si el lugar quedó funcionando (aparece si estaba fuera de servicio), cuánto se gastó en total (viene cargado con el monto declarado: corregilo si se gastó más o menos; debajo se ve la diferencia), un comentario y hasta 5 fotos. "Finalizar la orden" lo guarda todo.', roles: [ENCARGADO] },
          { texto: '"Pasar a Cancelada" pide el motivo (opcional): queda como comentario de la orden.', roles: [ENCARGADO] },
          { texto: '"Ver programaciones" lleva a Mantenimiento periódico, donde están los trabajos que se repiten. En el celular, entrá desde Más → Mantenimiento periódico (o desde el formulario).', roles: [ENCARGADO] },
        ],
      },
    ],
    consejo: 'Sin señal también podés registrar una orden: queda guardada en el celular como "Nueva · Sin enviar" y se envía sola cuando vuelve la señal.',
  },

  asignacion: {
    titulo: 'Cuadrillas',
    resumen: 'Acá se decide qué cuadrilla se encarga de cada trabajo pendiente, y se pasa un trabajo de una cuadrilla a otra si hace falta.',
    secciones: [
      {
        titulo: 'Qué ves',
        items: [
          '"Cuadrillas": cada cuadrilla con sus integrantes, las tareas que realiza y si está Disponible u Ocupada.',
          '"Órdenes pendientes de asignar": los trabajos que todavía no tienen cuadrilla. Primero los más urgentes y, a igual prioridad, los más antiguos.',
          '"Órdenes asignadas": los trabajos que ya tienen cuadrilla y todavía no terminaron.',
        ],
      },
      {
        titulo: 'Qué podés hacer',
        items: [
          'Asignar: en la orden pendiente, elegí la cuadrilla en "Asignar a" y tocá "Asignar". La orden cambia de estado y deja de figurar como pendiente.',
          'Solo se ofrecen las cuadrillas que realizan ese tipo de trabajo y no están ocupadas.',
          'Reasignar: si una cuadrilla no puede seguir, en "Órdenes asignadas" elegí otra cuadrilla y tocá "Reasignar". La orden mantiene su estado.',
          'Usá los filtros para encontrar una orden pendiente por texto, prioridad, tipo, lugar o fecha.',
        ],
      },
    ],
  },

  luminarias: {
    titulo: 'Luminarias',
    resumen: 'El registro del alumbrado público: cada luminaria del pueblo, sus datos técnicos, si funciona y las luminarias a futuro que planificó el intendente.',
    secciones: [
      {
        titulo: 'Registrar una luminaria',
        items: [
          'Completá el nombre (por ejemplo "Luminaria San Martín y Belgrano") y los datos técnicos (potencia, altura del poste, tipo de lámpara…).',
          'Escribí la latitud y la longitud en grados decimales, con punto (por ejemplo -31.1448). También podés agregarla tocando el mapa: Mapa → pestaña Luminarias → "Agregar luminaria".',
          'Elegí si es nueva (por ejemplo, LED) o vieja: es obligatorio. Si está apagada, desmarcá "Funciona correctamente". Después tocá "Registrar luminaria".',
          'Para cambiar una luminaria de nueva a vieja (o al revés), tocá "Editar", elegí la otra opción y "Guardar cambios": te pide confirmación. También se puede desde su ficha en el mapa.',
          'Si es una luminaria que el intendente planificó y todavía no se puso, marcá "Luminaria a futuro". No se le pueden asignar órdenes de trabajo hasta que se instale: ahí, en el Mapa → pestaña Luminarias, tocala y elegí "Marcar como instalada".',
        ],
      },
      {
        titulo: 'Consultar y modificar',
        items: [
          'Filtrá por nombre, datos técnicos o estado: Funciona, Fuera de servicio o A futuro.',
          '"Editar" carga la luminaria en el formulario; "Ficha" abre su historia; "Borrar" la elimina (si tiene órdenes de trabajo, FARO no deja borrarla).',
          'Para ver cómo está todo el alumbrado de un vistazo, entrá al Mapa → pestaña Luminarias. Ahí también podés cambiar el estado de una luminaria tocándola.',
        ],
      },
    ],
  },

  infraestructura: {
    titulo: 'Infraestructura',
    resumen: 'El registro de los lugares (plazas y espacios verdes) y las calles que mantiene el corralón, con sus datos y si están en condiciones o no. Las luminarias están aparte, en Más → Luminarias.',
    secciones: [
      {
        titulo: 'Registrar un lugar',
        items: [
          'Completá el nombre (uno fácil de reconocer, por ejemplo "Plaza San Martín"), el tipo de lugar y los datos técnicos (superficie, características…).',
          'Escribí la latitud y la longitud en grados decimales, con punto (por ejemplo -31.1448).',
          'Si el lugar está fuera de servicio, desmarcá "Funciona correctamente". Después tocá "Registrar lugar".',
        ],
      },
      {
        titulo: 'Consultar y modificar',
        items: [
          'En "Buscar y filtrar lugares" buscás por nombre o datos técnicos y filtrás por tipo y estado operativo.',
          '"Ficha" abre la historia completa del lugar.',
          '"Editar" carga el lugar en el formulario para corregirlo. Tocá "Guardar cambios" al terminar.',
          '"Borrar" elimina el lugar y no se puede deshacer. Si el lugar tiene órdenes de trabajo, FARO no deja borrarlo.',
        ],
      },
    ],
    consejo: 'Es más fácil agregar un lugar desde el Mapa con "Agregar lugar": tocás dónde está y no hace falta escribir coordenadas.',
  },

  ficha: {
    titulo: 'Ficha histórica',
    resumen: 'Todo lo que pasó en un lugar: sus datos y cada orden de trabajo que tuvo, con todos sus cambios, desde lo más reciente.',
    secciones: [
      {
        titulo: 'Qué ves',
        items: [
          'Arriba, el lugar elegido. Si llegaste desde el Mapa, Infraestructura o Mis tareas, ya viene elegido; si no, elegilo en la lista "Lugar".',
          'Los datos del lugar: tipo, estado operativo, ubicación, datos técnicos y cuántas órdenes tuvo.',
          'La "Línea de tiempo": cada orden registrada y cada cambio de estado, del más reciente al más antiguo. Al finalizar una orden también dice si el lugar volvió a funcionar y cuánto se gastó (ej: "Se gastó $ 15.000 ($ 5.000 menos de lo declarado)").',
        ],
      },
      {
        titulo: 'Qué podés hacer',
        items: [
          'En "Mostrar" elegí "Todos", "Abiertos" o "Cerrados" para ver solo los trabajos que te interesan.',
          'Cambiá de lugar desde la lista "Lugar" para consultar otro.',
        ],
      },
    ],
    consejo: 'Sirve para responder un reclamo: en un vistazo ves cuándo se trabajó en el lugar por última vez y qué se hizo.',
  },

  tareas: {
    titulo: 'Mis tareas',
    resumen: 'Los trabajos asignados a una cuadrilla, para registrar en el lugar cuándo se empiezan y cuándo se terminan.',
    secciones: [
      {
        titulo: 'Qué ves',
        items: [
          { texto: 'Arriba, tu cuadrilla de la cuenta (en la compu, el panel "Tu cuadrilla"; en el celular, debajo del título: "Cuadrilla Verde · 3 tareas · al día 10:42"). Si no aparece, pedile al encargado que la revise.', roles: [CAPATAZ] },
          { texto: '"Tu cuadrilla": elegí qué cuadrilla querés supervisar. FARO la recuerda para la próxima vez.', roles: [ENCARGADO] },
          '"Tareas asignadas": primero las más urgentes y, a igual prioridad, las más antiguas.',
        ],
      },
      {
        titulo: 'Qué podés hacer',
        items: [
          '"Iniciar tarea" cuando la cuadrilla empieza el trabajo y "Finalizar tarea" cuando lo termina.',
          '"Finalizar tarea" abre una ventana para contar cómo quedó. Todo es opcional: "El lugar quedó funcionando" (si el lugar tiene otro trabajo abierto viene desmarcada: marcala solo si ya anda), "¿Cuánto se gastó en total?" (viene cargado con el monto declarado: corregilo si se gastó más o menos, contando nafta, materiales o repuestos), un comentario y fotos del trabajo terminado (con "Sacar foto" o "Elegir fotos").',
          'En "Otras opciones" están los demás estados posibles. Cancelar pide el motivo (opcional), que queda como comentario.',
          '"Comentarios y fotos" sirve para contar cómo va el trabajo o mandar fotos (hasta 5 por comentario).',
          '"Ficha del lugar" muestra todo lo que se hizo antes en ese lugar.',
          '"Actualizar tareas" trae los trabajos recién asignados (en el celular es el botón ⟳ al lado del título).',
          'En el celular, cada tarea tiene "Ver en el mapa", "Ficha" y "⋯": el "⋯" muestra las otras opciones y los comentarios.',
        ],
      },
      {
        titulo: 'Sin señal',
        roles: [CAPATAZ],
        items: [
          { texto: 'Lo que inicies, finalices o canceles sin señal queda guardado en el celular, marcado "Sin enviar", y se envía solo cuando vuelve la señal: también el comentario, las fotos, si el lugar quedó funcionando y cuánto se gastó. Arriba se ve cuántos cambios faltan enviar.', roles: [CAPATAZ] },
          { texto: 'Antes de salir, tocá "Guardar copia local" para poder consultar tus tareas aunque abras FARO sin señal. "Ver copia local" la muestra y "Eliminar copia local" la borra del celular. En el celular es un solo renglón: "Guardar" o "Actualizar" y, en el "⋮", Ver, Borrar y "¿Para qué sirve?".', roles: [CAPATAZ] },
          { texto: 'Si dice "para revisar", el trabajo cambió mientras no tenías señal: FARO te muestra qué pasó y vos decidís qué hacer.', roles: [CAPATAZ] },
        ],
      },
    ],
  },

  usuarios: {
    titulo: 'Usuarios',
    resumen: 'El personal que usa FARO: acá se dan de alta las cuentas, se cambia el rol de cada persona y se da de baja a quien deja el corralón.',
    secciones: [
      {
        titulo: 'Dar de alta a una persona',
        items: [
          'Completá nombre, apellido, email (es el usuario con el que va a entrar), rol y una clave inicial. Después tocá "Dar de alta".',
          'Roles: el encargado del corralón ve todo; mesa de entradas registra trabajos y gestiona usuarios; el capataz ve y actualiza las tareas de su cuadrilla.',
          'Si el rol es capataz, elegí también la "Cuadrilla a cargo".',
        ],
      },
      {
        titulo: 'Gestionar el personal',
        items: [
          'Buscá por nombre, apellido o email, y en "Mostrar" elegí Activos, De baja o Todos.',
          '"Editar" carga a la persona en el formulario para cambiar sus datos o su rol.',
          '"Clave" le pone una contraseña nueva. Dásela en mano a la persona.',
          '"Dar de baja" hace que ya no pueda entrar, aunque tenga la sesión abierta. No se borra nada: sigue figurando en la historia de los trabajos.',
          '"Reactivar" le devuelve el acceso a alguien dado de baja.',
        ],
      },
    ],
  },

  mantenimiento: {
    titulo: 'Mantenimiento periódico',
    resumen: 'Los trabajos que se repiten solos (por ejemplo, cortar el pasto cada 15 días). Cada regla crea una orden de trabajo nueva en cada fecha prevista.',
    secciones: [
      {
        titulo: 'Qué ves',
        items: [
          '"Reglas configuradas": cada programación con su lugar, tipo, prioridad, cada cuánto se repite, la próxima fecha y si está Activa o Pausada.',
          'Podés buscar por texto y, en "Mostrar", elegir Todas, Activas o Pausadas.',
        ],
      },
      {
        titulo: 'Qué podés hacer',
        items: [
          '"Programar desde Trabajos" crea una programación nueva: completás el trabajo y marcás "Sí, programar este trabajo".',
          '"Editar" permite cambiar título, descripción, lugar, tipo, prioridad, cuadrilla preasignada y cada cuánto se repite.',
          '"Generar ya" crea en el momento la próxima orden, sin esperar a la fecha.',
          '"Pausar" deja de crear órdenes nuevas, sin borrar las ya creadas. "Reactivar" la vuelve a poner en marcha.',
          '"Borrar" elimina la regla y no se puede deshacer.',
          '"Desvíos" compara la fecha planificada con la fecha en que se cerró cada orden (a tiempo, adelantada, demorada, vencida). "Desvíos globales" muestra lo mismo para todo el municipio.',
        ],
      },
    ],
  },

  auditoria: {
    titulo: 'Auditoría',
    resumen: 'El registro de quién creó, modificó o eliminó cada dato importante de FARO, y cuándo. Se guarda solo: acá solo se consulta.',
    secciones: [
      {
        titulo: 'Buscar movimientos',
        items: [
          'Filtrá por tipo de registro (orden de trabajo, lugar, usuario…), número de registro, acción (creación, modificación o eliminación), quién hizo el cambio (su email) y fechas.',
          'Tocá "Buscar" para aplicar los filtros.',
        ],
      },
      {
        titulo: 'Leer los resultados',
        items: [
          'Cada fila dice la fecha, quién lo hizo, qué acción fue y sobre qué registro.',
          '"Ver cambios" muestra, campo por campo, cómo estaba antes y cómo quedó después.',
          'Si hay muchos resultados, usá "Anterior" y "Siguiente" para pasar de página.',
        ],
      },
    ],
  },

  gastoDiario: {
    titulo: 'Gasto del día',
    resumen: 'La caja del día: lo que se gastó en un día. Es la suma del gasto de los trabajos finalizados ese día más los gastos extra, que son los que no son de ningún trabajo (por ejemplo, la nafta del camión que pasó a buscar los desechos de varios trabajos).',
    secciones: [
      {
        titulo: 'Qué ves',
        roles: [ENCARGADO],
        items: [
          'Con las flechas "Día anterior" y "Día siguiente" cambiás de día (no se puede ir al futuro). Debajo del día dice si está abierto o cerrado, y a qué hora.',
          'Cada trabajo finalizado ese día se pinta con el color de su tipo de trabajo y muestra el lugar, la cuadrilla y lo que se gastó. Si no se informó ningún gasto, dice "Sin gasto informado" y suma $ 0. Los trabajos cancelados no aparecen.',
          'Los gastos extra van con borde punteado: concepto, quién lo cargó y monto. "+ Gasto extra" carga uno en el día que estás mirando.',
          'Abajo, el total del día. En la lista de partes de Reportes podés ver todos los días de un período y tocar uno para abrirlo acá.',
        ],
      },
      {
        titulo: 'Cerrar el día',
        roles: [ENCARGADO],
        items: [
          'El día se cierra solo a las 00:00 (hora de Argentina): "Cerrado a las 00:00 (automático)". También lo podés cerrar antes con "Cerrar el día": se guarda el total en ese momento y queda "Cerrado por tu nombre a las 18:40".',
          'No hay "reabrir": un día cerrado no se vuelve a abrir. Si después llega algo, se suma al día y queda marcado (ver más abajo).',
          'Un día sin ningún gasto no se cierra solo: dice "Sin gastos".',
          'El tacho de un gasto extra lo borra (te pide confirmar).',
        ],
      },
      {
        titulo: 'Lo que llega después del cierre',
        roles: [ENCARGADO],
        items: [
          '"Llegó después del cierre" marca un trabajo o un gasto extra que llegó al servidor cuando su día ya estaba cerrado. Pasa, por ejemplo, con un trabajo que se finalizó sin señal y se envió al volver la red.',
          'Esas cosas entran igual al día y el total se actualiza. Debajo del total se ve "Al cerrar: $ X · Ajustes posteriores: +$ Y": cuánto había cuando se cerró y cuánto cambió después (puede ser negativo si se borró un gasto extra).',
        ],
      },
      {
        titulo: 'Tus gastos extra',
        roles: [CAPATAZ],
        items: [
          'Acá cargás los gastos de hoy que no son de ningún trabajo (por ejemplo, la nafta del camión). Tocá "+ Gasto extra", escribí el concepto y el monto (ej: 8000 o 8000,50) y guardá.',
          'Ves solo tus gastos extra de hoy y cuánto cargaste. Los trabajos, el total del día y el cierre los ve el encargado.',
          'Podés borrar un gasto tuyo (con el tacho) mientras el día no esté cerrado.',
        ],
      },
      {
        titulo: 'Sin señal',
        roles: [CAPATAZ],
        items: [
          'Si no hay señal, el gasto queda guardado en tu celular con la marca "Pendiente de enviar" y se envía solo cuando vuelve la red. No se duplica.',
          'Si el servidor no lo acepta, aparece en el cartel de "cambios para revisar".',
        ],
      },
    ],
  },

  reportes: {
    titulo: 'Reportes',
    resumen: 'Los números del corralón: cuántos trabajos entraron, cuántos se resolvieron, qué cuadrilla los hizo y si el mantenimiento programado se cumple a tiempo.',
    secciones: [
      {
        titulo: 'Elegir el período',
        items: [
          'Elegí Hoy, Esta semana, Este mes o Este año. Con "Otras fechas" ponés desde y hasta cuándo.',
          'En "Agrupar la evolución" elegís si ver los números por día, por semana o por mes.',
        ],
      },
      {
        titulo: 'Qué ves',
        items: [
          'Arriba, los totales: órdenes creadas, resueltas, las que siguen abiertas, el total gastado en las finalizadas (con lo declarado al crearlas y la diferencia debajo) y qué parte del plan se cumplió a tiempo.',
          '"Evolución": órdenes creadas y cerradas en cada día, semana o mes.',
          '"Monto gastado": en cada día, semana o mes, dos barras una al lado de la otra: lo declarado al crear las órdenes finalizadas (verde) y lo que se gastó en total al finalizarlas (naranja). Si una orden se finalizó sin decir cuánto se gastó, cuenta lo declarado.',
          '"Por estado", "Por tipo de trabajo" y "Por cuadrilla": cómo se reparten las órdenes del período.',
          '"Mantenimiento programado": cómo vienen las órdenes del plan con fecha en el período.',
          '"Luminarias: nuevas y viejas": cuántas hay de cada una (y a futuro), cómo están hoy (funcionan, apagadas, en arreglo; nuevas en azul y viejas en naranja) y, en el período, cuántas órdenes tuvo cada grupo, cuántas por luminaria y cuánto se gastó.',
        ],
      },
      {
        titulo: 'Descargar',
        items: [
          '"Trabajos finalizados (CSV)" y "Desvíos del plan (CSV)" bajan los datos del período en un archivo que se abre con Excel. El de trabajos trae, de cada orden, el monto declarado, el gasto real y la diferencia.',
        ],
      },
    ],
  },
}

// Deja solo lo que corresponde al rol (los items y secciones sin "roles" los ve todo el mundo).
// Devuelve null si la pantalla no tiene ayuda. Las secciones que quedan vacías no se muestran.
export function ayudaPara(clave, rol) {
  const ayuda = AYUDA[clave]
  if (!ayuda) return null
  const aplica = (roles) => !roles || roles.includes(rol)
  const secciones = ayuda.secciones
    .filter((seccion) => aplica(seccion.roles))
    .map((seccion) => ({
      titulo: seccion.titulo,
      items: seccion.items
        .filter((item) => typeof item === 'string' || aplica(item.roles))
        .map((item) => (typeof item === 'string' ? item : item.texto)),
    }))
    .filter((seccion) => seccion.items.length > 0)
  return { ...ayuda, secciones }
}
