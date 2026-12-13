# Secciones propias: Cómo funciona, Trazabilidad y Confirmar

13 de diciembre de 2026. Rama `secciones`, sacada de `origin/main` (3248ac0).

## Para qué

La portada cuenta la historia en grande: el carrusel, el viaje de un peso, la maqueta de dónde falta ayuda y el cierre «¿Quién eres?». Faltan tres páginas propias a las que se llega desde la barra:

1. **Cómo funciona.** Hoy el botón de la barra solo salta al viaje de un peso dentro de la portada.
2. **Trazabilidad.** Aquí vuelve «Sigue la plata» con la animación de sus cinco pasos, que salió de la portada.
3. **Confirmar.** El ciudadano confirma lo que llegó y eso alimenta la bitácora del proyecto. Sin su confirmación, el giro no sale. Hoy pasa con las entregas; en las obras no.

Al jurado le sirve ver el ciclo completo con datos, incluida la tercera llave en una obra.

## Lo que decidió el usuario

- **Confirmación en obras, opción A: es obligatoria.** Cada parte (hito) de una obra necesita que la interventoría confirme en el sitio y, además, que la junta del barrio confirme con su código. Sin las dos no hay acta parcial ni giro.
- **Armado, opción 1:** tres páginas que aprovechan lo que ya existe. Los giros de obra no entran todavía a la caja sellada de giros: esa es la opción 2, si sobra tiempo.
- **Trazabilidad lleva la animación de los cinco pasos** de «Sigue la plata» (Quién la puso, Quién la compra, En qué, Dónde llega, Cómo va).

## Lo que no se hace

- No se toca la portada, salvo los enlaces que apuntan a las páginas nuevas.
- No se toca `lib/giros` ni la caja de giros de las entregas.
- No hay pasada de celular: primero escritorio a 1440. Las páginas no se pueden romper en celular, pero no se pulen ahí.
- No se inventan cifras: todo sale de los datos de la demo, y lo que es ejemplo se dice.

## Reglas que ya rigen

- La estética viene de GeoAid, con código nuevo. Cada capítulo tiene personalidad propia: franjas a todo el ancho en blanco, piedra y noche. Se mueve solo contenido real, ligado al scroll o a una acción, nunca adornos.
- Lectura simple: una idea por sección, barras simples y nada de tarjeta dentro de tarjeta.
- Textos concretos: sin etiquetas en mayúsculas, sin «·» y sin «→».
- Next.js 16.3: antes de escribir código de Next se leen las guías en `node_modules/next/dist/docs/`.

## 1. `/como-funciona`

Una página pública dentro de `(publico)`, con la barra y el pie de siempre. Tiene cuatro capítulos:

1. **Arriba:** el título «Ningún peso sale sin sus tres llaves» y una frase con el reto, para que se lea solo.
2. **Las tres llaves.** Reusa `llaves-seccion.tsx`, que está sin usar: una columna por llave, con quién la gira, qué revisa y un caso real de la demo en que frenó plata. El texto de Recibido se actualiza: la junta confirma las entregas y también cada parte de una obra.
3. **El giro.** Lo que pasa cuando giran las tres: se vuelve a consultar la factura en la DIAN, una factura se gira una sola vez, si se endosó la plata va al dueño de hoy, si se reclamó se retiene, si llegó menos se gira lo que llegó, y todo queda en la bitácora sellada. Lo ilustra un giro real de la demo, cuya revisión se marca paso a paso con el scroll (lo que devuelve `revisarGiro`).
4. **Quién hace qué.** Las personas del ciclo y lo que hace cada una: quien pone la plata, quien compra, el ordenador del gasto (firma el cupo; quien asigna no aprueba), el proveedor o contratista, la interventoría, la junta y coordinación (decide lo que se frena). Termina con tres puertas: Sigue la plata (`/trazabilidad`), Confirma lo que llegó (`/confirmar`) y Mira las emergencias (`/emergencias`).

## 2. `/trazabilidad`

1. **«Sigue la plata»** con sus cinco pasos tal como estaban: la caja en cuadros de $10 M que se reordena con el scroll. El componente se lleva de `src/components/inicio/` a su página. En la portada vivía dentro de las hojas fijas de `Portada`; aquí tiene que funcionar suelto, con la barra pública cambiando de color sobre fondo oscuro si hace falta.
2. **La bitácora sellada.** Los giros de la demo con su huella. Un botón comprueba la cadena en el navegador (`verifyChain` de `lib/giros/cadena.ts`) y dice si está entera o en qué registro se rompe. Cada giro enlaza a su folio en `/emergencias/{id}/pagos/{folio}`.

## 3. `/confirmar`: entregas y obras con el mismo código

**El flujo.** La página sigue siendo una sola, con un solo campo de código de seis números y el bloqueo a los tres intentos. El código encuentra una entrega, como hoy, o una parte de una obra. Para la obra:

1. La interventoría confirma en el sitio lo reportado. Cuando una parte queda completa y confirmada, pasa al estado nuevo **«espera a la junta»** (`por-junta`).
2. A la junta le llega un SMS con el código de esa parte. En la demo no se envía: el código se ve en el panel de quien contrata la obra (`compras/obras`) y en el de la interventoría, como pasa hoy con las entregas.
3. En `/confirmar` la junta ve la obra, la parte y lo que confirmó la interventoría (cantidad y unidad), y responde **«Sí, está hecho»** o **«No coincide»**. Si responde que no coincide, escribe qué ve.
4. Con «Sí», la parte pasa a **«espera el acta»** (`por-acta`) y sigue el camino de hoy: acta parcial, factura igual al acta y giro.
5. Con «No coincide», la parte se queda esperando a la junta, salta una alerta en la obra y la interventoría lo ve en su panel. La junta puede volver a confirmar cuando se arregle.
6. Todo queda en la bitácora de la emergencia: «La junta de … confirmó que la cimentación de la obra TL-TER-OBRA-01 está hecha: falta el acta parcial».

**Datos.**
- `Obra.junta`: el nombre de la junta del barrio, de ejemplo.
- `Hito.codigo`: seis números fijos por parte, en los datos de ejemplo.
- `ObrasDemo.juntas`: lo que respondió la junta en la demo, por obra y parte. Lo guardado antes de este cambio no lo trae, así que se lee con `?? {}`.
- `Obra.juntas`: en los datos de ejemplo, las partes que ya se pagaron traen la confirmación de la junta, para que la obra siga cuadrando.

**Reglas.**
- `vistaObra`: completo y confirmado por la interventoría, sin junta, da `por-junta`; con junta, `por-acta`.
- `aprobarActa` no aprueba sin la confirmación de la junta.
- La búsqueda por código mira las entregas y las partes de obra que esperan a la junta. Una parte que no espera a la junta no se encuentra.

**Pantallas que cambian por el estado nuevo:** la página pública de la obra, los paneles de la entidad, la interventoría y el contratista, y «Hoy» (`hoy.tsx`, `partes.tsx`). Todas lo nombran «Espera a la junta».

**Texto de `/confirmar`.** Habla de entregas y de obras: «Confirma lo que llegó o lo que se construyó». Los tres pasos se reescriben para cubrir los dos casos.

## Barra, pie y portada

- **Barra:** Emergencias, Cómo funciona (`/como-funciona`), Trazabilidad (`/trazabilidad`) y Confirmar (`/confirmar`).
- **Pie:** Cómo funciona apunta a `/como-funciona` y se suma Trazabilidad.
- **Cierre de la portada:** la puerta «Sigo la plata» lleva a `/trazabilidad`. El botón del carrusel sigue bajando al viaje de un peso.

## Pruebas

Las pruebas usan node:test con `pnpm exec tsx --test`.
- `vistaObra` da `por-junta` sin junta y `por-acta` con junta.
- `aprobarActa` no aprueba sin junta.
- La búsqueda por código encuentra una parte que espera a la junta y no encuentra una que no espera.
- Confirmar con «Sí» deja la parte lista para el acta; con «No coincide», la deja esperando a la junta y con su alerta.
- Antes de entregar: tipos, lint y build limpios, y una captura de cada página a 1440.

## Decisiones tomadas tras la revisión del diseño (a criterio de Claude; el usuario delegó)

- **La obra de ejemplo arranca con una parte esperando a la junta.** En los datos de ejemplo la cimentación llega a 14 de 14 zapatas fundidas y la interventoría la confirma en su última visita, así que al abrir la demo espera a la junta y su código funciona en `/confirmar` sin recorrer tres cuentas. Cambian el avance comprobado y el atraso de la obra de ejemplo; son datos de ejemplo.
- **La bitácora sellada de Trazabilidad es la de los giros:** `useGiros().ledger`, comprobada con `verifyChain` de `lib/giros/cadena.ts`, con enlace al folio de cada giro.
- **Tras un «No coincide» de la junta** la interventoría solo ve la alerta; la junta puede volver a confirmar. No hay botón nuevo para la interventoría.
- **Orden de trabajo por el cierre:** Trazabilidad, luego Confirmar en obras, luego Cómo funciona. Cada parte queda usable antes de pasar a la siguiente.

## Lo que queda a criterio de quien construye

- El movimiento de cada capítulo de Cómo funciona, siempre con contenido real.
- Los nombres de las juntas y los códigos de ejemplo.
- Si «Sigue la plata» necesita ajustes para vivir fuera de la portada.

## Después: «Gira tú las llaves» en Cómo funciona

El usuario eligió darle personalidad a Cómo funciona con las tres llaves como capítulos para girar con las reglas de verdad. La sección de las tres columnas (`llaves.tsx`) sale de la página y se borra; `ElGiro` y `Quien` se quedan.

- **Cupo** (blanco): dos controles, la plata que entra o sale de la caja y los puntos del reparto para el rubro de la compra. Los topes se recalculan con `topes()` sobre los rubros del terremoto, y la carpa de San José del Palmar ($750 M) pasa o no pasa. Estado local: no se guarda nada.
- **Datos** (piedra): las tres facturas de `ejemplosDeFactura` para TL-TER-0121; `revisarPorParte` las revisa parte por parte y la parte revisada se marca en el papel. Arranca cuando la factura entra en pantalla.
- **Recibido** (blanco): el SMS de la entrega TL-TER-0103 a Tadó en un celular; «llegó todo» o «llegaron 7.500». Muestra qué se gira y lleva a /confirmar con el mismo código para hacerlo de verdad.
- Abre con el arca de tres llaves de las cajas reales de la Colonia (oficiales reales distintos con cada llave).
