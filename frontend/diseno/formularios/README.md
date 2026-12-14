# Formularios nuevos de FARO

Diseño aprobado el 08/12/2026: **D + A en la compu** y **D + B en el celular**.

- **D · Cada formulario con su cara:** franja de color con ícono y título; el botón principal del mismo color
  (naranja crear, cian lugar, verde finalizar, rojo cancelar, azul oscuro usuarios).
- **A · Elegir tocando:** botones grandes en lugar de desplegables, y un resumen "Vas a crear: …".
- **B · Paso a paso:** en el celular, una pregunta por pantalla y "Revisar" antes de guardar.

Lienzo con todas las propuestas: https://claude.ai/artifact/JMTWXjgkDpQ3JZheMtj3BC (página "Recomendadas").

| Archivo | Para qué |
|---|---|
| `PLAN.md` | El plan paso a paso, con los archivos de cada paso |
| `PROMPT_CLAUDE_CODE.md` | El texto para arrancar Claude Code |
| `capturas/` | Cómo tiene que quedar cada pantalla |
| `referencias/` | Las mismas pantallas en HTML, con medidas y colores exactos (abrilas con doble clic) |

| Captura | Pantalla |
|---|---|
| `1-compu-nueva-ot.png` | Nueva OT en la compu |
| `2-compu-finalizar-ot.png` | Finalizar una OT en la compu |
| `3` a `6-celular-nueva-ot-paso*.png` | Nueva OT en el celular, pasos 1 a 4 |
| `7-celular-nueva-ot-revisar.png` | Nueva OT en el celular, revisar |
| `8-celular-finalizar-paso1.png` | Finalizar en el celular, primer paso |
| `9-codigo-de-colores.png` | Los colores de cada formulario, lado a lado |

Los datos de las pantallas (Plaza principal, orden #128, montos) son de ejemplo.
Las referencias usan las fuentes Montserrat e Inter; la app sigue con Segoe UI.

## Estado: implementado

Fecha: 09/12/2026. Los 7 pasos del plan están hechos:

| Commit | Qué hizo |
|---|---|
| `5307352` | El diseño como referencia |
| `e2d7f46` | Paso 1: encabezado con color e ícono por tipo de formulario |
| `8ec6d37` | Paso 2: botones grandes para elegir opciones |
| `088bb10` | Paso 3: el formulario de la orden con botones grandes y resumen |
| `ba007ce` | Paso 4: la orden nueva paso a paso en el celular |
| `0f022c0` | Paso 6: colores y botones grandes en el resto de los formularios |
| `c95722c` | Paso 5: Finalizar en verde y paso a paso en el celular |

**Dos correcciones al plan**, porque el plan quedó mal:

1. El plan daba `pasosDeFinalizar` y `textoResumenCierre` como funciones que ya existían en `cierreOrden.js`. **No existían**
   y se crearon en el Paso 5.
2. El plan pedía convertir `ElegirAntiguedad` a `ElegirOpcion`. **No se hizo**, y con razón: ya era un `fieldset` con radios
   nativos, y los `id` que genera los usan `FormularioLugarMapa` y `FormularioPunto` para mover el foco con
   `getElementById`. Convertirlo habría roto el foco en dos pantallas sin que fallara ningún test. Solo se le cambió el
   aspecto a pastillas, por CSS.

**Nada se probó en pantalla todavía**: solo lint, build y tests. La prueba manual está en
`frontend/diseno/formularios/PRUEBA_MANUAL.md`.
