<p align="center">
  <img src="public/characters/cast.jpg" alt="Engi, Cyb y Rob" width="560" />
</p>

<h1 align="center">jotahagents</h1>
<p align="center"><b>1mj0t4h's ide</b></p>

jotahagents es un IDE conversacional con tres personajes. Cada uno es un orquestador:
cuando le das una tarea, la divide en partes y lanza **hasta 70 agentes jr que trabajan
en paralelo**, revisan su propio trabajo y se evalúan entre ellos. Podés ver en vivo cuántos creó, en qué está cada uno,
abrir la sesión de cualquiera y seguir hablando con él, mientras lanzás otras tareas.

| Personaje | Especialidad |
|---|---|
| **Engi** 🕵️ | Engineering: IA, desarrollo, DevOps, cloud, apps móviles, web y desktop |
| **Cyb** 🥷 | Cybersecurity: ciberseguridad, ciberdefensa, hardening, respuesta a incidentes |
| **Rob** 🤖 | Robotics: robótica, electrónica, mecatrónica, firmware y sistemas embebidos |

<p align="center">
  <img src="docs/desktop.png" alt="jotahagents en escritorio" width="760" />
  <img src="docs/mobile.png" alt="jotahagents en móvil" width="190" />
</p>

## Cómo funciona

1. **Elegir el equipo.** En el chat elegís cuántos agentes trabajan: 70 (máximo), 50,
   30, 10, 3, o 1 (solo el orquestador, sin sub-agentes). En **Auto** el personaje
   decide cuántos hacen falta, siempre hasta 70.
2. **Planificar.** El personaje divide la tarea en partes independientes.
3. **Lanzar.** Cada parte la toma un agente jr con su propia sesión: `engi 1 jr`,
   `engi 2 jr`… (o `cyb N jr` y `rob N jr`). Todos corren en paralelo con un límite
   de simultaneidad configurable; el resto espera en cola.
4. **Controlar la calidad.** Antes de que el personaje use un resultado, pasa por tres
   capas:
   - **Auto-verificación (feedback loop):** cada agente revisa su propia entrega contra
     su objetivo y la corrige si encuentra problemas.
   - **Evaluación entre agentes:** otro agente del equipo le pone nota de 1 a 5. Si no
     llega al mínimo, la entrega vuelve al autor con los comentarios y se rehace una vez.
   - **Guardrails:** reglas que se aplican en código y no se pueden saltar: se ocultan
     claves y tokens, no se aceptan entregas vacías ni gigantes y nunca hay más de 70
     agentes. Podés sumar reglas propias en **Ajustes → Calidad**; se agregan a cada
     agente y los evaluadores rechazan lo que las rompa.
5. **Unir.** El personaje junta los resultados, dando más peso a los mejor evaluados.

### Los agentes jr

Cada agente jr es una criatura de colores con ojos de punto. Su forma y color salen de
su número, así que en un equipo de 70 no hay dos iguales, y lleva un detalle de su
orquestador: el sombrero de Engi, la vincha de Cyb o la antena de Rob. Su cara muestra
qué está haciendo: duerme en cola, se mueve mientras trabaja, mira de reojo mientras
se revisa, sonríe cuando terminó, pone cara de duda si lo rechazaron y tiene ojos en
cruz si falló. Tocá cualquiera para abrir su sesión, ver sus evaluaciones y seguir
hablando con él.

Mientras tanto podés darle otra tarea al mismo personaje o a otro: cada misión corre
de forma independiente.

## Proveedores

Cada personaje puede usar un proveedor distinto, y cada proveedor tiene un modelo para
el personaje y otro (más rápido) para los sub-agentes. Todo se configura en **Ajustes**.

| Proveedor | Qué necesitás |
|---|---|
| Claude | API key de Anthropic |
| OpenAI | API key de OpenAI |
| Gemini | API key de Google AI Studio |
| Grok | API key de xAI |
| Ollama | Ollama corriendo localmente (`http://localhost:11434`) |
| Demo | Nada. Simula sub-agentes para probar la interfaz sin gastar tokens |

Las claves se guardan solo en tu dispositivo. Los nombres de modelo son editables,
así que podés usar cualquier modelo que ofrezca tu proveedor.

## Stack

- **React + TypeScript + Vite** para la interfaz.
- **Tauri 2** como shell nativo: el mismo código se empaqueta para Windows, macOS y
  Linux, y Tauri 2 también compila a Android e iOS. Los instaladores son livianos y
  las llamadas a los proveedores salen por el cliente HTTP nativo, sin limitaciones
  de CORS.
- La misma app corre como **web** (`npm run dev`).

## Desarrollo

```bash
npm install
npm run dev          # versión web en http://localhost:1420
npm test             # pruebas
npm run tauri dev    # app de escritorio (requiere Rust y las dependencias de Tauri)
npm run tauri build  # instaladores
```

Para Android/iOS: `npm run tauri android init` / `npm run tauri ios init` y luego
`npm run tauri android dev` / `npm run tauri ios dev`.

### Notas para la versión web

Algunos proveedores no aceptan pedidos directos desde un navegador. Si ves errores de
red en la web, usá la app de escritorio. Para Ollama en la web, iniciá Ollama con
`OLLAMA_ORIGINS` incluyendo el origen de la app.

## Estructura

```
src/
  core/
    characters.ts    # Engi, Cyb y Rob: personalidad, áreas y ejemplos
    orchestrator.ts  # misiones: planificar, lanzar sub-agentes, unir resultados
    plan.ts          # lectura del plan que devuelve el modelo
    pool.ts          # límite de sub-agentes simultáneos
    prompts.ts       # instrucciones del orquestador, sub-agentes y síntesis
    providers/       # Claude, OpenAI, Gemini, Grok, Ollama y Demo
  state/store.ts     # estado de la app (persistido en el dispositivo)
  ui/                # barra lateral, chat, panel de sub-agentes y ajustes
src-tauri/           # shell nativo (desktop y móvil)
```

## Licencia

MIT
