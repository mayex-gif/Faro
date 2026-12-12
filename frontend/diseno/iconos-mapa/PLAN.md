# Íconos de OT en el mapa: plan

Mostrar en el mapa un ícono por cada **tipo de OT abierta** en cada lugar, para saber qué trabajo hay sin abrir el panel.
Es una **capa nueva encima** del mapa: no cambia cómo se dibujan hoy los lugares, las calles, los tramos ni los postes,
ni el backend.

> Esta rama (`feature/iconos-ot-mapa`) sale de `feature/historial-con-colores` (PR #82), porque necesita las variables
> `--tipo-*` y `aspectoDelTipo`. Hasta que la #82 entre a `develop`, la PR de esta rama muestra también esos cambios.

## Qué queremos

- Sobre cada lugar con OT abiertas, un **círculo con el ícono del tipo de trabajo** (los mismos dibujos de `Icono.jsx`:
  poda, pasto, pintura, bacheo, limpieza, luminaria, otro).
  - Relleno del círculo: el color fuerte del tipo (`--tipo-*-franja`, vía `aspectoDelTipo`), con el ícono en blanco.
    Al principio era el tono clarito (`--tipo-*-fondo`), pero sobre el mapa se veía casi blanco: se cambió al verlo en
    el navegador, a pedido del usuario. Blanco sobre la franja da 3,46:1 o más (alcanza el 3:1 de los gráficos).
  - Borde del círculo (3px): el color de la **OT más urgente de ese tipo**, con el **mismo criterio** con que se pinta el
    lugar (`colorDelResumen`): por prioridad (`COLORES_PRIORIDAD`) o, si el mapa está coloreado "por estado", el color
    del estado.
- Varias OT en el mismo lugar:
  - de tipos distintos → un círculo por tipo, uno al lado del otro (el tipo más urgente primero);
  - del mismo tipo → un solo círculo con un numerito ("2");
  - más de 3 tipos → 3 círculos + un círculo gris "+N".
- Dónde va:
  - `ESPACIO_VERDE` (polígono, "Lugar") → en el centro del polígono;
  - `CALLE` → en el medio del tramo de la OT; si la OT no tiene tramo, en el medio de la calle;
  - `LUMINARIA` → no (ya tienen el poste).
- Solo de cerca: con **zoom ≥ 16** (el mismo valor que `ZOOM_MINIMO_TRAMO`). De lejos no se ven.
  Pestañas "Todo el pueblo" y "Calles"; en "Luminarias" no.
- Tocar un círculo hace **lo mismo que tocar el lugar** (abre su panel) y muestra el mismo tooltip.
- Accesibilidad: cada marca tiene un texto para lectores de pantalla, por ejemplo
  "Pintura, prioridad media; Corte de pasto, 2 órdenes".

## Pasos (un paso = un commit)

0. **Docs:** este plan en `frontend/diseno/iconos-mapa/PLAN.md`.
1. **Reglas:** mover el objeto `trazos` de `Icono.jsx` a `frontend/src/utils/trazosIconos.js` (nuevo) y que `Icono.jsx` lo
   importe. No exportar funciones sueltas desde `Icono.jsx` (el lint de React lo marca). Los íconos se ven igual que antes.
2. **Reglas y tests:** en `frontend/src/utils/iconosMapa.js` (nuevo), funciones puras para agrupar las OT por tipo y
   ubicar las marcas (ver "Decisiones"). Tests en `frontend/tests/iconosMapa.test.js` (nuevo), con `node:test`.
3. **Reglas y tests:** `htmlMarcaOrdenes` en el mismo archivo: arma el HTML de los círculos (con el `<svg>` de
   `trazosIconos.js`), el número, el "+N" y el texto para lectores. Todo texto que venga de datos va escapado.
4. **Componente y estilos:** en `MapaLugares.jsx`, una capa aparte con `L.marker` + `L.divIcon` por marca, que se muestra u
   oculta según el zoom (`zoomend`). Estilos en `frontend/src/estilos-iconos-mapa.css` (nuevo): círculos de 30px, ícono
   de 18px, sombra suave.
5. **Leyenda y docs:** una línea en la leyenda del mapa ("Ícono: tipo de trabajo · borde: prioridad"), una sección en
   `frontend/MAPA_CALLES.md` y `frontend/diseno/iconos-mapa/PRUEBA_MANUAL.md` (nuevo), ordenado por riesgo.

## Reglas

- No se cambia la lógica del mapa existente ni el backend. Es una capa nueva encima.
- En cada paso se corren `npm test`, `npm run lint` y `npm run build` dentro de `frontend`.

## Lo que encontramos al leer el código

**Línea de base** (rama en `645c0db`): 545 tests, pasan 544 (la falla `formatearValorCampo` ya venía de antes);
`npm run lint` con 1 error previo en `src/pages/PaginaAuditoria.jsx:33`; `npm run build` da bien.

**Datos que ya existen y se reusan:**

- Las geometrías vienen en GeoJSON (`[longitud, latitud]`) en `lugar.ubicacion`: `Polygon` para los lugares,
  `LineString` o `MultiLineString` para las calles, `Point` para las luminarias. Leaflet usa `[latitud, longitud]`.
- `agruparPorLugar` (utils/mapa.js) arma `{ lugar, ordenes, principal }` con `ordenes` **ya ordenadas por urgencia**
  (prioridad de mayor a menor; a igual prioridad, la más vieja primero).
- `colorDelResumen(resumen, modo)` (utils/mapa.js) devuelve el color del lugar según `modoColor` (`'prioridad'` o
  `'estado'`). Pasándole `{ principal: ordenMasUrgenteDelTipo }` da el borde de cada círculo, igual que ya se hace con los
  tramos de las calles.
- Las calles con OT traen `resumen.tramos` (`[{ orden, geometria, texto }]`), que arma `conTramos` (utils/calles.js) con
  `tramoDeLaOrden`. `tramoDeLaOrden` devuelve `null` tanto para "toda la calle" como para "no se encontró el tramo".
- El tooltip del lugar se arma con `textContent` (`crearEtiqueta` en `MapaLugares.jsx`) y el click llama a
  `onSeleccionar(id)` si el mapa no está ocupado.
- Los íconos de `Icono.jsx` son un solo trazo (`d`) cada uno, sin relleno. Los 7 de `TIPOS_TRABAJO` existen.
- `ZOOM_MINIMO_TRAMO = 16` es una constante interna de `MapaLugares.jsx`.

## Decisiones

**Calles con varios tramos: un grupo de círculos por tramo.** Las OT de una calle se agrupan por su tramo: cada tramo
lleva sus círculos en su medio, y las OT sin tramo (toda la calle, o un tramo que no se encontró) van en el medio de la
calle. Así el ícono queda arriba del pedazo de calle donde está el trabajo, igual que el color del tramo. Por eso, en vez
de un solo `puntoDelIcono` por lugar, hay una función que devuelve **varias marcas por lugar**, cada una con su punto
y sus OT.

**El medio de una línea se mide por largo**, no por cantidad de vértices. En una `MultiLineString` se mide sobre el largo
total de todas sus partes.

**El centro de un polígono** es su centroide (el centro de su área); si el polígono no tiene área (puntos repetidos o en
línea), se usa el centro de su caja.

**Lugares o calles guardados como un punto suelto** (`Point`) llevan su marca en ese punto, con todas sus OT. Lo decidió el
usuario. Las luminarias siguen sin marcas, tengan la geometría que tengan.

**"+N" cuenta tipos**: N es la cantidad de tipos que no entran en los 3 círculos. El texto para lectores de pantalla
nombra **todos** los tipos, también los del "+N".

**El color del borde se valida antes de meterlo en el HTML.** En el modo "por estado" viene del backend y un estado se
puede configurar con cualquier texto: solo se usa si es un color hexadecimal (`#` y 3, 4, 6 u 8 dígitos); si no, el gris
de "sin trabajos". Los textos (nombres de tipo, prioridades) también van escapados.

**Zoom:** una constante nueva `ZOOM_ICONOS_ORDENES = 16` en `utils/iconosMapa.js`, con el mismo valor que
`ZOOM_MINIMO_TRAMO`, para poder probarla con tests.
