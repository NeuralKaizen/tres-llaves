# Tres Llaves v2: brief para construir las secciones

Lee este documento completo antes de escribir código. La calidad de la página de referencia es el piso, no el techo.

## 1. Qué es esto

GovTech Hackathon 2026, reto "Gasto de la emergencia con control previo" (PNUD). Contexto real: terremoto del 10 de agosto
de 2026 en el Chocó (M7,4), 84 % de los contratos fueron directos, más de $1 billón de aportes privados quedan fuera de los
registros del Estado y los contratos no tienen un identificador común.

**Tres Llaves**: ningún peso de una emergencia se gira sin sus tres llaves:

- **Cupo**: el rubro (agua, albergue, salud, alimentación, aseo) tiene tope libre y quien compra lo firmó.
- **Datos**: la factura es válida en la DIAN (simulada), no está repetida, cobra el precio pactado al asignar (la comparación con el mercado se hace antes, en la mesa de ofertas).
- **Recibido**: la junta de acción comunal confirma con un código de 4 dígitos que llegó lo que se pagó.

El viaje de un peso: Necesidad (EDAN de la alcaldía) → Convocatoria → Postulación → Asignación (llave Cupo) → Entrega y
factura (llave Datos) → Recibido (llave Recibido) → Pago. Cada entrega tiene un **folio común** `TL-TER-0103`.

Reglas que ya están en el código (no las reimplementes, úsalas):

- **Cupo dinámico** (`topes()` en `src/lib/llaves.ts`): cada rubro recibe su % del total comprometido, nunca menos de lo ya
  asignado. Si entra más plata, los topes suben solos. Un rubro con menos de $1 M libre queda bloqueado.
- **Regla del tiempo** (`capFor(provider, start)`): el tope de un proveedor depende de cuándo se inscribió respecto al inicio
  de la emergencia (`BANDS`). Empresa creada después del desastre: tope de $100 M y la revisa una persona.
- **Alertas en tres puertas** (`src/lib/revisiones.ts`): al publicar una convocatoria (gasto duplicado, cupo, saldo de quien
  compra), al postularse (sobrecosto, proveedor atípico, tope del proveedor) y al facturar/recibir (factura repetida,
  sobrecosto, entrega incompleta).
- **Calificación** de cada emergencia (`calificar()` en `vista.ts`): cinco medidas, nota de 0 a 5, historial de proveedores y
  el reparto por rubro que sirve de punto de partida a la siguiente emergencia parecida (La Mojana arrancó con el del Atrato).

Tres emergencias: **Terremoto del 10 de agosto** (activa, la de la historia principal), **Inundaciones en La Mojana**
(activa, joven) e **Inundaciones del Atrato** (cerrada, calificada). Hoy es `HOY = "2026-12-12"` (`src/lib/datos`).

Actores (con cuenta): Coordinación de la emergencia; quien compra (Fondo nacional, Gobernación del Chocó, Fundación Manos
del Pacífico, Cooperación internacional); proveedores (Distribuidora Río Sipí, Droguería Andágueda, una empresa que aún no se
inscribe). El público entra sin cuenta: ve todo, aporta, confirma entregas con su código, reporta lo que no llegó.

Todo es de ejemplo y así se dice (pie de página). No inventes cifras en el texto: toda cifra sale de los datos.

## 2. Qué ya existe (léelo antes de escribir)

| Archivo | Qué da |
| --- | --- |
| `src/lib/llaves.ts` | tipos de llaves y rubros, `topes`, `isBlocked`, `capFor`, `BANDS`, `phaseOf`, formatos: `money` ($1.250 M, recibe millones), `moneyLong`, `pesos`, `number`, `percent`, `dateLong`, `dateShort`, `dateTiny`, `when` |
| `src/lib/datos/` | `EMERGENCIAS`, `findEmergencia`, `HOY`, `ACTORS`, `PROVIDERS`, tipos (`Emergencia`, `Necesidad`, `Convocatoria`, `Oferta`, `Asignacion`, `Entrega`, `Invoice`...) |
| `src/lib/vista.ts` | `vista()` deriva TODO de una emergencia: `totales`, `rubros`, `actores` (saldo de cada uno), `pagos` (`Pago`: asignación + entrega + llaves + fase + comprador + proveedor + municipio + necesidad), `necesidades` (cubierto, en convocatoria, pendiente, quién cubre), `convocatorias` con `ofertas` revisadas, `log`, `calificacion`. También `vistaOf`, `allPagos`, `providerRoom`, `nextFolio`, `findProvider` |
| `src/lib/flujos.ts` | hooks `useVista(id)` y `useSession()`; acciones: `aprobarCupo`, `asignarOferta`, `registrarFactura`, `confirmarRecibido`, `decidir`, `findByCode` |
| `src/lib/demo.ts` | el estado de la demo en localStorage (`tres-llaves:v3`): `signIn`, `signOut`, `setEmergencia`, `addAporte`, `setPcts`, `addProvider`, `addConvocatoria`, `addOferta`, `addAsignacion`, `addDonation`, `record` (bitácora), `resetDemo` |
| `src/lib/revisiones.ts` | `revisarOferta`, `revisarConvocatoria`, `worst`, `PRICE_TOLERANCE` |
| `src/lib/cuentas.ts` | `ACCOUNTS`, `ROLES`, `findAccount` |
| `src/lib/fotos.ts` | `FOTOS`, `foto(id)`, `RUBRO_FOTO` (fotos reales con crédito) |
| `src/lib/ui.ts` | **el sistema**: `container`, `display`, `pageTitle`, `sectionTitle`, `blockTitle`, `lead`, `body`, `label`, `figure`, `button({variant,size})`, `card`, `rows`, `field`, `fieldLabel`, `chip(tone)`, `dot`, `pill(active)` |
| `src/components/base/` | `llaves.tsx` (`KeyRow`, `KeyDots`, `PhaseChip`, `CheckList`, `StateIcon`, `KeyMark`), `foto.tsx` (`Foto`), `seccion.tsx` (`PageIntro`, `Section`, `Empty`), `cifra.tsx` (`Cifra`), `menu.tsx`, `tabs.tsx` |
| `src/components/shell/` | barra pública, pie, franja de la emergencia, `PanelShell` + `usePanel()` (en los paneles: `account`, `nit`, `emergencia`, `view`) |
| `src/components/emergencia/` | **la página de referencia** (`resumen.tsx`) y piezas reutilizables: `MoneyFlow`, `PagoFila` + `PagoFilaHead` + `pagoDate`, `NecesidadFila`, `PagoFrenado` + `reasonOf` |
| `src/components/motion/reveal.tsx` | `WordReveal`, `Rise`, `CountUp` |
| `src/components/rubro-icon.tsx` | `RUBRO_ICONS` |

Versión anterior (solo para leer lógica, no para copiar diseño): el commit `84f1ec7` tiene `lib/proveedores.ts`,
`lib/facturas.ts` y `lib/recibidos.ts`.

**Antes de escribir código Next**: este es Next 16.3.8, distinto a lo que conoces. Lee lo pertinente en
`node_modules/next/dist/docs/`. `params` es una Promise (`await params` en server, `use(params)` en client). `PageProps<"/ruta">`
y `LayoutProps<"/ruta">` son globales. `useSearchParams` en un client component necesita un `<Suspense>` arriba.

## 3. Reglas de diseño (no negociables)

Mira primero la referencia: http://localhost:3020/emergencias/terremoto-2026 y su código en `src/components/emergencia/`.

1. **Base neutra, color solo con significado.** Papel/piedra/tinta para todo. Verde bosque = giró / avanza / marca. Maíz =
   espera. Rojo alerta = frenado. Nada de verde o amarillo decorativo. Nada de degradados de adorno.
2. **Una idea por sección.** Cada `Section` tiene un título que dice la idea ("Frenados antes de salir", no "Pagos") y una
   frase que explica. Mucho aire: no compactes datos.
3. **Filas antes que cajas.** Varias cosas = `rows` (filas con línea fina). `card` solo para un objeto (un pago, una oferta,
   una factura) y **nunca una tarjeta dentro de otra**. Nada de grillas de tarjetas iguales como relleno.
4. **Tipografía grande y cifras grandes**: `pageTitle`, `sectionTitle`, `Cifra`, `figure`. Números con la clase `num`.
5. **Sin etiquetas en mayúsculas**, sin "eyebrows" encima de cada título, sin `·` para unir metadatos, sin "→" en el texto
   (íconos de lucide sí), sin numeración 01/02/03 salvo que el contenido sea de verdad una secuencia (el viaje de un peso sí lo es).
6. **Barras simples para comparar** (como `MoneyFlow` o la barra de `NecesidadFila`). Nunca fotos con porcentajes encima.
7. **Fotos reales** solo con `<Foto>` (lleva el crédito; el contenedor necesita `relative` y alto). Donde aporten contexto,
   no de relleno. No pongas dos fotos de uniformados juntas.
8. **Movimiento**: solo el de entrada de la página (`PageIntro` ya lo trae) y el que responde a una acción (abrir, confirmar,
   un número que cambia porque el usuario hizo algo). Nada de fade-up en cada sección, nada de animación abstracta.
9. **Paneles con cuenta**: la barra oscura ya está (`PanelShell`). La página empieza con `PageIntro` (título = la pregunta del
   actor contestada, p. ej. "Lo que necesita tu decisión hoy") y debajo lo que pide acción primero.
10. **Escritorio primero (1440 px)**, pero que no se rompa en 390 px.
11. **Accesible**: foco visible, `aria-label` en lo que solo es ícono, contraste, `prefers-reduced-motion` respetado
    (`Rise`/`WordReveal` ya lo hacen).

## 4. Reglas de texto

- Español de Colombia, tuteo, frases cortas, voz activa. Nombra las cosas como las entiende quien las usa: "Tu saldo", "Lo
  que falta", "Te pagan cuando la junta confirme"; no "Estado de ejecución presupuestal".
- Un botón dice lo que pasa: "Publicar convocatoria", "Asignar a Agua Clara", "Liberar el pago". El mensaje de después usa el
  mismo verbo ("Publicaste la convocatoria").
- Vacíos y errores dicen qué hacer, sin disculparse.
- Cuando algo es simulado (DIAN, RUES, la revisión con IA "Jev"), dilo una vez, en una línea discreta.
- Los códigos de recibido (4 dígitos) **nunca** se muestran en páginas públicas: solo la junta los tiene. En el panel del
  proveedor tampoco. En el panel de quien compra sí ("el código que le diste a la junta").

## 5. Reglas de datos y de código

- **Todo sale de `useVista` / `usePanel().view`.** No calcules totales a mano en la página; si `vista()` no trae algo, escribe
  una función pura en tu propio archivo de lógica (p. ej. `src/lib/proveedor.ts`) que lo derive de la vista.
- **Todo cambio pasa por las acciones** de `flujos.ts` o `demo.ts`. Así lo que hace un actor aparece en las páginas de los otros
  (eso es la demo: el proveedor factura, la junta confirma, el pago gira y la página pública lo muestra).
- Al hacer algo, deja huella en la bitácora: las acciones ya lo hacen; si usas `add*`, pasa `who` y `what` claros.
- **No edites archivos compartidos**: `src/lib/*` existentes, `src/lib/datos/*`, `src/components/{base,shell,emergencia,motion}`,
  `src/app/globals.css`, `src/app/layout.tsx`, ni los `layout.tsx` de los paneles. Si de verdad necesitas un cambio ahí
  (un campo, una acción, un arreglo), **no lo hagas**: anótalo en tu reporte final con el porqué y el cambio exacto.
- Trabaja solo en tus carpetas (abajo). Otros tres agentes trabajan a la vez en las suyas.
- Componentes de cliente con `"use client"` donde haga falta. Lo que lee la demo es de cliente (localStorage); el servidor
  renderiza los datos de ejemplo y luego se hidrata.
- TypeScript estricto, sin `any`. Nombres en español como el resto del código. Comentarios cortos que dicen el porqué.
- **Prohibido**: `pnpm build` o `next build` (rompe el servidor de desarrollo), reiniciar el servidor (ya corre en
  http://localhost:3020), hacer commits, instalar dependencias.

## 6. Rutas entre secciones (contrato)

| Ruta | Dueño | Para qué |
| --- | --- | --- |
| `/emergencias/{id}` | yo | resumen (la referencia) |
| `/emergencias/{id}/plata` | A | la caja, los aportes, los topes por rubro |
| `/emergencias/{id}/territorio` | A | necesidades por municipio |
| `/emergencias/{id}/pagos?estado=frenada\|espera\|pagada\|rechazada` | A | todos los pagos |
| `/emergencias/{id}/pagos/{folio}` | A | el viaje completo de un pago |
| `/emergencias/{id}/convocatorias` | A | convocatorias abiertas (solo emergencias activas) |
| `/emergencias/{id}/calificacion` | A | la calificación |
| `/coordinacion`, `/plan`, `/caja`, `/pagos`, `/bitacora` | B | panel de coordinación |
| `/compras`, `/comprar`, `/convocatorias`, `/pagos`, `/aporte` | C | panel de quien compra |
| `/compras/convocatorias?convocatoria={id}` | C | abre esa convocatoria con sus ofertas |
| `/proveedor`, `/convocatorias`, `/postulaciones`, `/entregas`, `/empresa` | D | panel del proveedor |
| `/proveedor/convocatorias?convocatoria={id}` | D | abre el formulario para postularse a esa convocatoria |
| `/entrar?cuenta={id}&siguiente={ruta}` | yo | entrar con una cuenta de ejemplo |
| `/confirmar?codigo={4 dígitos}` | yo | la junta confirma una entrega |
| `/aportar?emergencia={id}&necesidad={id}` | yo | una persona dona a una necesidad |

Si un enlace lleva a una emergencia distinta de la que tiene abierta el panel, la página de destino llama
`setEmergencia(...)` (los paneles muestran `demo.emergencia`).

## 7. Cómo revisar tu trabajo (obligatorio antes de reportar)

1. `cd ~/VALKYRIA/tres-llaves/tres-llaves && pnpm exec tsc --noEmit` sin errores (si un error es de la carpeta de otro agente,
   ignóralo y dilo).
2. `pnpm exec eslint <tus carpetas>` sin errores.
3. Capturas a 1440 de cada página, varias alturas, y **míralas** (con la herramienta Read sobre el PNG):

   ```bash
   # multi.mjs es un script local de capturas por Chrome DevTools (no está en el repo)
   # posiciones en pantallas: 0 = arriba, 0.9 = una pantalla abajo...
   CDP_PORT=<tu puerto> node cdp/multi.mjs http://localhost:3020/<ruta> <carpeta>/<nombre> "0,0.9,1.8" 1440 900
   # con sesión de la demo y/o estado extra:
   SESSION=fondo STATE='{"emergencia":"mojana-2026"}' CDP_PORT=<puerto> node cdp/multi.mjs http://localhost:3020/compras ...
   # 6º argumento opcional: JS que corre antes de las capturas (p. ej. hacer clic en un botón)
   ```

   Compara contra la referencia (`/emergencias/terremoto-2026`). Si tu página se ve más apretada, más plana, con más cajas o
   con más colores que la referencia, no está lista.
4. Prueba los flujos de punta a punta con el JS previo (clic, escribir, enviar) y captura el después. Comprueba que el
   cambio aparece donde debe (p. ej. en la página pública del pago).
5. Tu reporte final: qué construiste (rutas), qué flujos probaste, rutas de las capturas, pedidos de cambios a archivos
   compartidos (exactos), y lo que quedó pendiente. Corto.
