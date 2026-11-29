<p align="center">
  <img src="public/characters/cast.jpg" alt="Engi, Cyb y Rob" width="560" />
</p>

<h1 align="center">jotahagents</h1>
<p align="center"><b>1mj0t4h's ide</b></p>

jotahagents es un IDE conversacional con tres personajes. Cada uno es un orquestador:
cuando le das una tarea, la divide en partes y lanza **decenas o cientos de sub-agentes
que trabajan en paralelo**. Podés ver en vivo cuántos creó, en qué está cada uno,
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

1. **Planificar.** El personaje recibe tu tarea y decide en cuántas sub-tareas
   independientes dividirla (o usa la cantidad que elijas: 5, 10, 25, 50, 100, 200…).
2. **Lanzar.** Cada sub-tarea se convierte en un sub-agente con su propia sesión
   (su propio historial de mensajes). Todos corren en paralelo, con un límite de
   simultaneidad configurable; el resto espera en cola.
3. **Unir.** Cuando terminan, el personaje junta los resultados en una sola respuesta.

Mientras tanto podés darle otra tarea al mismo personaje o a otro: cada misión corre
de forma independiente. También existe el modo **Directo** para charlar con el
personaje sin lanzar sub-agentes.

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
