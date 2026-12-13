# Índice de las emergencias en la maqueta: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Debajo del título "Dónde falta ayuda" va el índice de las tres emergencias. Cada fila aparece cuando cae su alfiler, marca su alfiler al pasar el mouse y lleva a su parada con un clic.

**Architecture:** El momento en que cae cada alfiler se mueve a `guion.ts` (`caida`), para que la maqueta y el índice usen el mismo número. El índice es un componente nuevo dentro de `donde-falta.tsx`: cada fila es su propio componente, con su opacidad ligada al scroll. La fila de botones de abajo pasa a verse solo durante las paradas.

**Tech Stack:** Next.js 16.3.8, React 19.2 (con React Compiler), motion (`motion/react`), lenis, Tailwind 4, Three.js 0.187. Pruebas con `node:test` corridas con `tsx --test`. El repo no tiene un ejecutor de pruebas y no se agrega ninguno.

**Spec:** `docs/portada-v3.md`, sección 3, viñeta "Índice de las emergencias".

## Global Constraints

- Commit o push solo cuando el usuario lo pida. Los pasos de commit de este plan quedan pendientes hasta entonces.
- No tocar `docs/portal-v3.md`, `docs/portal-v3-plan.md`, `docs/referencias/` ni `.superpowers/`: son de otra sesión.
- Textos concretos, sin adorno. Sin mayúsculas sostenidas en etiquetas, sin "·" y sin "→" en la interfaz.
- Barras simples. Sin tarjeta dentro de tarjeta.
- No hay cifras nuevas: el índice usa `crisis` tal como ya lo usan las fichas (`falta`, `activa`, `lugares`).
- Movimiento solo ligado al scroll o a una acción. Nada decorativo.
- Escritorio primero, a 1440 px. En celular (sin hoja fija) el índice no se muestra.
- No correr `prettier --write`.
- Antes de escribir código de Next, leer la guía que toque en `node_modules/next/dist/docs/`. Este cambio no toca APIs de Next.

## Review Focus

- **Una fila que todavía no se ve no se puede tocar:** si su alfiler no ha caído (opacidad < 0,5), la fila no recibe clics ni mouse.
- **Escritorio angosto (1280 × 800):** el índice no tapa la maqueta. Comparte ancho con el texto de entrada (`max-w-[26rem]`).
- **Pantalla baja (1440 × 720, la sección mide como mínimo 680 px):** el índice entra completo encima de los créditos y no choca con la fila de botones, que en ese momento está oculta.
- **Teclado:** cada fila es un `button`. Al recibir el foco marca su alfiler, igual que con el mouse, y el anillo de foco se ve.
- **Índice y fila de botones nunca a la vez:** en el país solo se ve el índice; en una parada, solo la fila de botones; en los vuelos se cruzan.

---

### Task 1: La caída de cada alfiler en el guion

**Files:**
- Modify: `src/components/inicio/guion.ts`: agregar `caida`.
- Modify: `src/components/inicio/maqueta.tsx:~593`: usar `caida` en vez de `tramo(i * 0.22, i * 0.22 + 0.5, m.alfileres)`.
- Test: `src/components/inicio/guion.test.ts` (nuevo).

**Interfaces:**
- Produces: `export function caida(m: Momento, i: number): number`, en `guion.ts`. Va de 0 a 1 y dice cuánto ha caído el alfiler de la emergencia `i` (desde 0). Es la fórmula de hoy: el alfiler `i` cae entre `i * 0.22` y `i * 0.22 + 0.5` de `m.alfileres`.

- [ ] **Step 1: Escribir la prueba que falla**

```ts
import assert from "node:assert/strict";
import { test } from "node:test";

import { ALFILERES, CAPAS, caida, momento } from "./guion";

const en = (alfileres: number) => momento(CAPAS + ALFILERES * alfileres, 3);

test("ningún alfiler ha caído antes de su tramo", () => {
  assert.equal(caida(en(0), 0), 0);
  assert.equal(caida(en(0), 2), 0);
});

test("los alfileres caen en orden", () => {
  assert.ok(caida(en(0.3), 0) > 0);
  assert.equal(caida(en(0.3), 2), 0);
});

test("al terminar el tramo todos cayeron", () => {
  for (const i of [0, 1, 2]) assert.equal(caida(en(1), i), 1);
});
```

- [ ] **Step 2: Correrla y ver que falla**

Run: `pnpm exec tsx --test src/components/inicio/guion.test.ts`
Expected: FAIL, porque `guion.ts` no exporta `caida`.

- [ ] **Step 3: Implementar `caida(m: Momento, i: number): number` en `guion.ts` y usarla en `maqueta.tsx`**

En la maqueta solo cambia de dónde sale el número; el resultado es el mismo.

- [ ] **Step 4: Correr la prueba, los tipos y el lint**

Run: `pnpm exec tsx --test src/components/inicio/guion.test.ts && pnpm exec tsc --noEmit && pnpm exec eslint src/components/inicio`
Expected: 3 pruebas pasan, sin errores de tipos ni de lint.

- [ ] **Step 5: Commit (solo si el usuario lo pide)**

```bash
git add src/components/inicio/guion.ts src/components/inicio/guion.test.ts src/components/inicio/maqueta.tsx
git commit -m "Maqueta: la caída de cada alfiler va en el guion"
```

### Task 2: El índice bajo el título

**Files:**
- Modify: `src/components/inicio/donde-falta.tsx`: los componentes `Indice` y `Fila`, el bloque del título, la fila de botones y la etiqueta de los alfileres del país.

**Interfaces:**
- Consumes: `caida(m, i)` y `momento(px, n)` de `guion.ts`; `crisis: Crisis[]`, `ir(i: number)`, `setEncima` y `faltaDe` de `donde-falta.tsx`.
- Produces: `function Fila({ crisis, i, n, avance, encima, onEncima, ir }: { crisis: Crisis; i: number; n: number; avance: MotionValue<number>; encima: string | null; onEncima: (id: string | null) => void; ir: (i: number) => void })`. Es una fila del índice, con su propio `useTransform`, así que va como componente aparte y no como un `map` con hooks.

- [ ] **Step 1: Hacer el índice y ponerlo bajo el texto de entrada**
  - **Dónde va:** dentro del bloque del título, con `mt-9` y el mismo ancho (`max-w-[26rem]`). Solo con hoja fija (`pinned`).
  - **Cuándo se ve y se toca:**
    - La opacidad de la fila `i` es `clamp((caida(momento(v, n), i) - 0.6) / 0.4)`, con `y` de 10 px a 0.
    - Con opacidad < 0,5 lleva `pointer-events: none`.
    - El bloque del título deja de ser tocable cuando `titulo` < 0,5.
  - **Cada fila es un `button`, con estas columnas:**
    1. El punto de 10 px: `bg-alerta` si `activa && falta > 0.005`; si no, blanco con anillo `ring-black/15`.
    2. El nombre (`font-display`, 17 px, semibold) y debajo "{place}, {n} municipios" (13,5 px, `text-niebla`).
    3. A la derecha:
       - activa: "Falta el X %" en `text-alerta` y una barra de 1,5 de alto, `bg-bosque-700` sobre `bg-piedra`, con el ancho de lo cubierto (`1 - falta`);
       - cerrada: solo "Cerrada" en `text-niebla`.
  - **Separadores:** líneas finas entre filas (`divide-y divide-black/8`). No van tarjetas.
  - **Acciones:**
    - con el mouse o el foco encima, `onEncima(id)`; al salir, `onEncima(null)`;
    - con un clic, `ir(i)`;
    - la fila marcada se pinta con `bg-white/60`.

- [ ] **Step 2: La fila de botones solo en las paradas**

La opacidad de la `nav` pasa a ser `1 - momento(v, n).pais`, y sus `pointer-events` se encienden por encima de 0,5. Se borra el `botones` de hoy.

- [ ] **Step 3: La etiqueta del alfiler se marca desde el índice**

`Etiqueta` de un alfiler del país recibe `activa={encima === alfiler.id}`. La cabeza del alfiler ya crece con `resaltado`.

- [ ] **Step 4: Tipos y lint**

Run: `pnpm exec tsc --noEmit && pnpm exec eslint src/components/inicio`
Expected: sin errores.

- [ ] **Step 5: Revisar con capturas**

Run, desde el scratchpad:

```
GL=1 CDP_PORT=95xx node cdp/seq.mjs http://localhost:3020/ v6/i '<pasos>' 1440 900
```

Repetirlo a 1280 × 800 y a 1440 × 720. Los pasos ponen el scroll en `top + 0`, `+700`, `+960`, `+1672` y `+4700`. También pasan el mouse por la fila de La Mojana, le hacen clic y leen `scrollY - top`.

Expected:
- en `+0` no hay filas;
- en `+700` aparece la primera;
- en `+960` están las tres y no hay fila de botones;
- en `+1672` no hay índice y sí fila de botones;
- en `+4700` vuelve el índice;
- con el mouse encima, crece el alfiler de La Mojana;
- el clic deja el scroll en 2672;
- a 1280 × 800 el índice no tapa la maqueta, y a 1440 × 720 entra completo.

- [ ] **Step 6: Commit (solo si el usuario lo pide)**

```bash
git add src/components/inicio/donde-falta.tsx
git commit -m "Maqueta: índice de las emergencias bajo el título"
```
