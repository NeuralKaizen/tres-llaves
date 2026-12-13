# Secciones propias: plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** tres páginas públicas, `/trazabilidad`, `/confirmar` con las obras y `/como-funciona`, enlazadas desde la barra y el pie.

**Architecture:** son páginas de servidor en `src/app/(publico)/` que montan componentes de cliente. Las reglas de la junta en obras viven en `src/lib/obras/` (cálculo puro más acciones sobre el estado de la demo) y se prueban con node:test.

**Tech Stack:** Next.js 16.3, React 19, Tailwind 4, motion/react y pnpm. Las pruebas corren con `pnpm exec tsx --test`.

**Spec:** `docs/superpowers/specs/2026-12-13-secciones-design.md`

## Global Constraints

- Textos en español, concretos, sin etiquetas en mayúsculas, sin «·» y sin «→».
- Solo se mueve contenido real, ligado al scroll o a una acción.
- Una idea por sección y nada de tarjeta dentro de tarjeta.
- Escritorio a 1440 primero; en celular no se rompe.
- No se toca `lib/giros`, salvo para leer.
- Las cifras salen de los datos de la demo.

## Review Focus

1. **Estado guardado de antes del cambio.** Un `localStorage` sin `obras.juntas` no rompe nada: se lee con `?? {}`. Lo cubre la prueba de la Tarea 2.
2. **Código de una parte que no espera a la junta.** No se encuentra y cuenta como intento fallido. Lo cubre la prueba de la Tarea 2.
3. **La junta confirma dos veces.** La segunda vez no duplica nada ni cambia el estado. Lo cubre la prueba de la Tarea 2.
4. **«Sigue la plata» fuera de la portada.** Sin las hojas de `Portada`, la fijación con el scroll sigue funcionando. Se revisa con una captura en la Tarea 1.
5. **Bitácora de giros vacía.** En el primer render (antes de `useGiros`) no se muestra «cadena entera» con 0 giros. Se revisa en la Tarea 1.

---

### Task 1: `/trazabilidad`

**Files:**
- Create: `src/app/(publico)/trazabilidad/page.tsx`
- Create: `src/components/trazabilidad/bitacora-sellada.tsx`
- Move: `src/components/inicio/sigue-la-plata.tsx` a `src/components/trazabilidad/sigue-la-plata.tsx`

**Interfaces:**
- Consumes: `useGiros(emergencia?)` (con `.ledger: GiroEvent[]`), `verifyChain(ledger): ChainCheck` y `shortHash`.
- Produces: la ruta `/trazabilidad`.

- [ ] Montar `SigueLaPlata` en la página, con `SiteHeader overlay` si sus fondos oscuros lo piden, y comprobar con capturas que los cinco pasos avanzan con el scroll.
- [ ] `BitacoraSellada`: los últimos giros (folio con enlace a `/emergencias/{emergencia}/pagos/{folio}`, estado, monto, quién recibe y la huella corta) y un botón «Comprobar la cadena» que muestra «La cadena está entera: N giros» o «Se rompe en el registro N: …».
- [ ] Verificar: `pnpm typecheck`, más una captura a 1440 de la parada 1, la parada 5 y la bitácora.
- [ ] Commit: «Trazabilidad: Sigue la plata con sus cinco pasos y la bitácora sellada de los giros».

### Task 2: la junta confirma las partes de una obra

**Files:**
- Modify: `src/lib/obras/tipos.ts`: `Obra.junta: string`, `Obra.juntas: Record<string, Junta>`, `Hito.codigo?: string`, `ObrasDemo.juntas?: Record<string, Junta>` y `interface Junta { estado: "confirmado" | "no-coincide"; fecha: string; nota?: string }`. La clave es `${obra.id}:${hito.id}`.
- Modify: `src/lib/obras/datos.ts`:
  - la junta de ejemplo;
  - un código de seis números por hito;
  - `FUNDIDAS` con 14 días hasta la última visita (2026-12-03), con las fechas que hagan falta;
  - `juntas` confirmadas para cerramiento y demolición.
- Modify: `src/lib/obras/calculo.ts`: `EstadoHito` suma `"por-junta"`; `HitoVista.junta?: Junta`; completo y confirmado sin junta confirmada da `por-junta`; con junta confirmada da `por-acta`; una alerta cuando la junta dijo «no coincide».
- Modify: `src/lib/obras/flujo.ts`:
  - `confirmarJunta(obra: Obra, hitoId: string, estado: Junta["estado"], nota?: string): boolean`;
  - `buscarParte(codigo: string): { obra: Obra; hito: HitoVista } | undefined`, que encuentra solo partes en `por-junta`;
  - `aprobarActa` no cambia, porque ya exige `por-acta`;
  - el registro en la bitácora de `revisar` dice que falta la junta.
- Modify: `src/components/participa/confirmar.tsx`:
  - el código busca una entrega o una parte;
  - la pantalla de la parte responde «Sí, está hecho» o «No coincide» con una nota;
  - el texto cubre los dos casos.
- Modify: `src/components/obra/{partes,entidad,interventor,contratista,hoy,publica}.tsx`: el estado `por-junta` se nombra «Espera a la junta», y la entidad y la interventoría ven el código.
- Test: `src/lib/obras/junta.test.ts`

- [ ] Escribir las pruebas:
  - `vistaObra` con los datos de ejemplo deja la cimentación en `por-junta` y cerramiento y demolición en `girado`;
  - con `juntas[obra:cimentacion] = confirmado` queda en `por-acta`;
  - con `no-coincide` sigue en `por-junta` y aparece una alerta;
  - un estado de demo sin `juntas` no falla;
  - `buscarParte(codigo de cimentación)` encuentra la parte y `buscarParte(codigo de estructura)` devuelve undefined;
  - `confirmarJunta` dos veces deja una sola junta.
- [ ] Correrlas y ver que fallan.
- [ ] Implementar los tipos, los datos, el cálculo y el flujo; correr las pruebas y ver que pasan.
- [ ] Ajustar las pantallas. Verificar con `pnpm typecheck`, más capturas de `/confirmar` con el código de la cimentación, la obra pública y el panel de la entidad.
- [ ] Commit: «Obras: la junta confirma cada parte con su código antes del acta y del giro».

### Task 3: `/como-funciona`, la barra y el pie

**Files:**
- Create: `src/app/(publico)/como-funciona/page.tsx`
- Create: `src/components/como-funciona/{giro,quien}.tsx`
- Move: `src/components/inicio/llaves-seccion.tsx` a `src/components/como-funciona/llaves.tsx`, con el texto de Recibido actualizado.
- Modify: `src/components/shell/site-header.tsx`: NAV queda Emergencias `/emergencias`, Cómo funciona `/como-funciona`, Trazabilidad `/trazabilidad` y Confirmar `/confirmar`.
- Modify: `src/components/shell/site-footer.tsx`: Cómo funciona apunta a `/como-funciona` y se suma Trazabilidad.
- Modify: `src/components/inicio/cierre.tsx`: «Sigo la plata» lleva a `/trazabilidad`.

- [ ] Capítulos:
  - arriba, el título;
  - las llaves;
  - el giro, con la revisión de un giro real de la demo marcándose con el scroll;
  - quién hace qué, con las tres puertas.
- [ ] Verificar: `pnpm typecheck`, `pnpm lint`, `pnpm build`, la suite de pruebas y capturas a 1440.
- [ ] Commit: «Cómo funciona: las tres llaves, el giro y quién hace qué; la barra lleva a las páginas nuevas».
