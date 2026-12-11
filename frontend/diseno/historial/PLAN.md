# Historial con colores: plan

Cambiar el aspecto de la **Ficha histórica del lugar** (la línea de tiempo) para que cada evento se reconozca de un vistazo:
qué tipo de trabajo era y qué pasó. **No cambia la lógica**: ni el pedido de la historia, ni el filtro Todos/Abiertos/Cerrados,
ni el backend.

## Qué queremos

- Cada evento tiene un **fondo clarito** y una **franja a la izquierda** según el **tipo de trabajo** de su OT
  (`evento.tipoTrabajo`, que el backend ya manda en todos los eventos). Ejemplo: corte de pasto = fondo verde clarito.
- Además, una **pastilla** con ícono y el nombre del tipo ("Corte de pasto"), para no depender solo del color
  (lo pide la guía de estilos).
- Un **circulito blanco con ícono** que dice **qué pasó** (reemplaza al `.evento-punto` actual):

| Evento | Ícono | Color |
|---|---|---|
| `ORDEN_CREADA` | `agregar` | naranja de crear (`--formulario-crear-fuerte`) |
| `CUADRILLA_ASIGNADA` y `CUADRILLA_REASIGNADA` | `cuadrilla` | azul oscuro (`--formulario-ajustes`) |
| `CAMBIO_ESTADO` que cierra la OT como **Finalizada** | `finalizar` | verde (`--formulario-finalizar`) |
| `CAMBIO_ESTADO` que cierra la OT como **Cancelada** | `cerrar` | rojo (`--formulario-cancelar`) |
| Otro `CAMBIO_ESTADO` | `historia` | borde con `evento.estadoNuevoColor` (como hoy) |

- **Regla:** el verde fuerte con ✓ es SOLO "Finalizada" y el rojo SOLO "Cancelada". Los fondos por tipo son muy claritos
  para que no se confundan.
- El **cierre** (evento de finalizar) se ve como un bloque con 3 datos grandes en vez de la frase larga de `cierreDelEvento`:
  - **Lugar**: Funciona / Sigue fuera de servicio (de `lugarFunciona`).
  - **Gasto**: el monto (`gastoReal`) y abajo, chico, la diferencia contra lo declarado (`montoAproximado`).
  - **Trabajo**: `minutosDeTrabajo` con `duracionLegible`, y abajo, chico, cuánto esperó para atenderse (`minutosDeEspera`).
  - Se muestran solo los datos que vengan. Si no viene ninguno, no se muestra el bloque.

## Colores

Ya medidos: texto/fondo ≥ 7:1, franja/fondo ≥ 3:1. Se usan tal cual.

| Tipo (valor) | Fondo | Franja | Texto |
|---|---|---|---|
| `CORTE_DE_PASTO` | `#EFF7E6` | `#4E8A1E` | `#2F5A10` |
| `PODA` | `#F6EEE6` | `#8A5A2B` | `#5C3A18` |
| `ALUMBRADO` | `#FFF6DD` | `#A87C0C` | `#6B4A06` |
| `LIMPIEZA` | `#EAF4FB` | `#378ADD` | `#0C447C` |
| `PINTURA` | `#F1F0FE` | `#7F77DD` | `#3C3489` |
| `BACHEO` | `#F2F2F2` | `#878787` | `#444444` |
| `OTRO` o desconocido | `#F7F8F9` | `#7A8D96` | `#172B36` |

La franja de `OTRO` era `#81949D`, pero sobre su fondo daba 2,97:1 y no llegaba al 3:1. Se oscureció apenas a `#7A8D96`
(3,25:1), que a la vista es casi el mismo gris. Las demás franjas dan entre 3,21:1 y 5,11:1.

## Pasos (un paso = un commit)

0. **Docs:** este plan en `frontend/diseno/historial/PLAN.md`.
1. **Reglas y tests:** en `frontend/src/utils/historia.js`, funciones puras:
   - `aspectoDelTipo(tipoTrabajo)` → `{ clase, etiqueta, icono }` usando `TIPOS_TRABAJO`; desconocido o null → `'tipo-otro'`.
   - `marcaDelEvento(evento)` → `{ icono, clase, texto }` según la tabla de arriba (el texto es para lectores de pantalla).
   - `datosDelCierre(evento)` → lista de `{ titulo, valor, nota }` (vacía si no hay nada). Reusa `duracionLegible`,
     `formatearPesos` y `diferenciaDeGasto`.
   - No se borra ni se cambia `cierreDelEvento` ni las demás funciones (las usan otras partes y otros tests).
   - Tests en `frontend/tests/historiaAspecto.test.js`, con `node:test` como los demás.
2. **Estilos:** en `frontend/src/index.css`, variables `--tipo-<nombre>-fondo`, `--tipo-<nombre>-franja` y
   `--tipo-<nombre>-texto` con la tabla de colores, comentadas como las `--formulario-*`.
3. **Componente:** en `frontend/src/components/LineaDeTiempo.jsx`, cada `<li>` lleva la clase del tipo (fondo + franja
   izquierda de 4px, sin bordes redondeados del lado de la franja), la pastilla del tipo y el circulito con ícono.
   Estilos en `frontend/src/App.css`, junto al bloque `.linea-tiempo`.
4. **Cierre:** el bloque de 3 datos en el evento de finalizar (grilla de 3 columnas; 1 columna en ≤ 760px).
   Se mantiene la marca "Orden cerrada".
5. **Docs:** sección "Historial con colores" en `frontend/GUIA_ESTILOS.md` con la tabla de colores, y
   `frontend/diseno/historial/PRUEBA_MANUAL.md` con qué mirar en pantalla, ordenado por riesgo.

## Paso 6 (extra): el mismo color en toda la app

El tipo de trabajo tiene el mismo color en todas las pantallas, con las variables `--tipo-*`.

- Componente nuevo `PastillaTipoTrabajo` (ícono + nombre, con su propia clase `.tipo-*`). Lo usan la línea de tiempo,
  Trabajos, Mis tareas, Mantenimiento, Asignación, Reasignación y Cuadrillas.
- **Trabajos** pinta la fila entera: fondo del tipo, franja de 4 px, línea blanca entre filas. La fila elegida mantiene el
  fondo y se marca con 2 px azul oscuro arriba y abajo (sigue el texto "En edición"). Las pastillas de estado y prioridad
  van blancas con borde fino.
- **Mis tareas**: la franja de la izquierda sigue siendo la **prioridad** (lo que el capataz mira primero); el **fondo** es el
  del tipo.
- Asignación, Reasignación y Cuadrillas **también** llevan la pastilla, pero no pintan filas.
- **`.tipo-lugar` no se toca**: lo siguen usando los tipos de lugar (Puntos, Ficha del lugar) y los roles (Usuarios).
- Un tipo desconocido ahora se ve como "Otro" (antes se veía el valor crudo).

## Reglas

- No se cambia la lógica: ni el pedido de la historia, ni el filtro Todos/Abiertos/Cerrados, ni el backend.
- En cada paso se corren `npm test`, `npm run lint` y `npm run build` dentro de `frontend`.
- Accesibilidad: el color nunca es la única pista (siempre ícono + texto), y los íconos decorativos con `aria-hidden`.

## Lo que encontramos al leer el código

**Línea de base** (develop en `4ac30aa`): 517 tests, pasan 516. La única falla, `formatearValorCampo`, ya venía de antes.
`npm run lint` ya da 1 error antes de empezar (`'nombre' is defined but never used` en `src/pages/PaginaAuditoria.jsx:33`);
no es parte de este trabajo. `npm run build` da bien.

**Finalizada o Cancelada.** `EventoHistoriaDTO` no trae un dato que diga cuál de las dos es: trae `cierre` (true si el estado
nuevo es de cierre) y el nombre del estado nuevo (`estadoNuevo`). El resto del proyecto ya resuelve esto con una sola regla:
**un estado de cierre cuyo nombre empieza con "cancel" es una cancelación; cualquier otro estado de cierre es una
finalización** (`esCancelacion` y `esFinalizacion` en `utils/cierreOrden.js`, y `OrdenTrabajoService.esCancelacion` en el
backend). Decisión: el historial **reusa esas mismas funciones**, así se comporta igual que el pop-up de finalizar y, si
algún día cambia la regla, cambia en un solo lugar. El riesgo es el mismo que ya tiene todo el proyecto: si alguien
renombra "Cancelada" a algo que no empieza con "cancel", se vería como Finalizada.

**"Trabajo" en vez de "Tardó".** Hoy el texto del cierre dice "Tardó X en atenderse" para la espera y "El trabajo llevó X"
para el trabajo, y el plan de la fecha real pedía que esos dos números tuvieran nombres bien distintos. Decisión: el dato
grande se titula **"Trabajo"**, y abajo, chico, va cuánto esperó para atenderse.

**Datos que ya existen y se reusan:**

- Íconos: `agregar`, `cuadrilla`, `finalizar`, `cerrar` e `historia` existen en `Icono.jsx`, igual que los de cada tipo de
  trabajo (`pasto`, `poda`, `luminaria`, `limpieza`, `pintura`, `bacheo`, `otro`). `Icono` ya pone `aria-hidden="true"`.
- `TIPOS_TRABAJO` (en `utils/ordenesTrabajo.js`) ya tiene `valor`, `etiqueta` e `icono` de cada tipo.
- `formatearPesos` y `diferenciaDeGasto` están en `utils/cierreOrden.js`; `duracionLegible` en `utils/historia.js`.
- Los tipos de evento que manda el backend son `ORDEN_CREADA`, `CAMBIO_ESTADO`, `CUADRILLA_ASIGNADA` y
  `CUADRILLA_REASIGNADA`.
- `minutosDeEspera` y `minutosDeTrabajo` solo vienen en el último cierre de cada OT (si la OT se reabrió, los cierres
  anteriores no los traen).
