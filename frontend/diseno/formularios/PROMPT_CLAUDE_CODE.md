# Prompt para pegarle a Claude Code

Abrí Claude Code **en la carpeta del repo** (`C:\Proyectos\Faro` en la compu principal, o `C:\Users\54351\Proyectos\Faro`
en la otra) y pegale todo lo que está entre las dos líneas.

---

Respondeme siempre en español rioplatense. Estoy aprendiendo: explicame cada paso con palabras simples, decime la ruta
completa de cada archivo y si es NUEVO o EXISTENTE, y separá los archivos por capa (componente, hook, reglas en utils,
estilos, tests, docs).

Vamos a cambiar la interfaz de los formularios de FARO (frontend React + Vite, carpeta `frontend`). El plan completo
está en `frontend/diseno/formularios/PLAN.md`. Leelo entero antes de hacer nada. En la misma carpeta están:
- `capturas/`: cómo tiene que quedar cada pantalla (PNG). Miralas con tu herramienta de leer archivos.
- `referencias/`: las mismas pantallas en HTML con los colores, tamaños y espacios exactos. Usalas como guía de
  medidas, pero **no las copies tal cual**: adaptá el diseño a los componentes y estilos que ya existen
  (`components/Icono.jsx`, `index.css`, `App.css`, la fuente Segoe UI de la app, `GUIA_ESTILOS.md`).

Reglas:
1. **No cambiar la lógica** (envío, cola sin señal, validaciones, recurrencia, tramos, gasto real, fotos) ni el
   backend. Solo cómo se ve y cómo se elige.
2. **Un paso del plan = un commit.** Antes de cada paso explicame la idea y mostrame una tabla con los archivos que vas
   a tocar. Después de cada paso corré, dentro de `frontend`: `npm test`, `npm run lint` y `npm run build`, y decime
   el resultado.
3. **No hagas commit ni push vos**: dejá los cambios sin commitear para que yo los revise en Source Control, los
   pruebe y los commitee. Al terminar cada paso, pasame el mensaje de commit sugerido (en español, imperativo,
   descriptivo) y el `git status` que tendría que ver.
4. No publiques nada en GitHub. Contraseñas y secretos no van en el repo, ni en los docs, ni en el chat.
5. Si algo del plan no cierra con el código real, frená y preguntame antes de inventar.

Arrancá por el **Paso 0** del plan: revisá en qué rama estoy, que `git status` esté limpio y que `develop` esté al día
con `origin/develop`. Después pasá al Paso 1.

---
