# Tres Llaves frente al reto

Reto: [Gasto de la emergencia con control previo](https://hack.usecroma.com/retos/gasto-de-la-emergencia/md), GovTech Hackathon 2026.

La pregunta del reto es cómo poner en una misma plataforma el gasto de la emergencia de todos los actores, con reglas que se verifican antes de asignar recursos y no solo después. La respuesta de Tres Llaves: cada pago sale solo cuando giran tres llaves (Cupo, Datos y Recibido), y lo que una regla frena se queda en la caja hasta que una persona decide.

Dónde probar cada cosa está en [demo.md](demo.md).

## Los cinco criterios

| Criterio | Peso | Cómo responde el prototipo | Dónde verlo |
|---|---|---|---|
| Impacto público | 30 % | El sobrecosto, la factura repetida y el proveedor que pasa su tope se frenan antes del giro. El cuadre por rubro se recalcula con cada registro y es público | Pago TL-TER-0104 (38 % más de lo pactado), panel del proveedor Río Sipí (factura ya cobrada en otro pago), `/emergencias/{id}/plata` |
| Solución técnica | 25 % | El tope de cada rubro es un porcentaje del total comprometido por todos los actores. Cuando entra o sale plata, los topes se recalculan, nunca por debajo de lo ya asignado. El rubro que queda por encima se fija ahí, se bloquea y los demás ceden la diferencia | `topes` y `sobreTope` en `src/lib/llaves.ts`; «Rubros por encima de su tope» en `/coordinacion` |
| Innovación | 20 % | La regla actúa antes: una oferta que no cabe en el cupo no se puede elegir, y con las tres llaves giradas la plataforma revisa todo otra vez antes de girar. En las obras, la plata no va adelante de lo medido en el sitio | Convocatoria de carpas en `/portal/ejecutor`; `src/lib/giros/revisar.ts`; `/emergencias/{id}/obra` |
| Viabilidad | 15 % | No reemplaza a SECOP: toma de ahí la trayectoria y los precios. DIAN y RUES se consultan por Croma cuando hay llave y, si no, la pantalla dice «simulado». Cada cambio de topes, asignación y decisión queda en una bitácora encadenada con SHA-256 | [giros.md](giros.md), [datos-publicos.md](datos-publicos.md), `/coordinacion/bitacora` |
| Pitch | 10 % | La demo recorre el ciclo completo con datos: proveedor validado, rubro con tope, asignación, factura, recibido y alerta | [demo.md](demo.md) |

## Las seis piezas del sistema

| Pieza del reto | En Tres Llaves |
|---|---|
| 1. Actores registrados | Financiadores, quienes compran con su ordenador del gasto, proveedores, interventoría y coordinación, cada uno con su panel. Los aportes de cada financiador se registran y se ven en `/emergencias/{id}/plata` |
| 2. Rubros y topes | La coordinación reparte los porcentajes por rubro y los puede mover; cada cambio queda en la bitácora con su fecha |
| 3. Proveedores validados | Existencia legal, trayectoria en SECOP y antecedentes. El tope de cada proveedor depende de cuándo se inscribe y de cuándo se constituyó, y se comparte entre empresas del mismo representante legal (`capFor` en `src/lib/llaves.ts`) |
| 4. Asignación con cupo | Cada asignación descuenta del cupo de su rubro. Quien asigna no aprueba: el cupo lo firma el ordenador del gasto. El rubro lleno bloquea |
| 5. Factura y recibido | La factura se consulta en la DIAN, debe ser única y cobrar el precio pactado. La junta de acción comunal confirma lo recibido con un código que no pasa por el proveedor |
| 6. Cuadre permanente | Lo facturado no supera lo asignado ni lo asignado el tope. La diferencia frena la llave y aparece como alerta en la coordinación y en la página pública |

## Dónde entra la inteligencia artificial

Claude lee las facturas en PDF y llena el formulario; no decide nada. Las decisiones son reglas fijas que cualquiera puede leer en el código. El detalle, con lo que es real y lo que es simulado, está en [DECLARACION_IA.md](../DECLARACION_IA.md).

## Las restricciones del reto

| Restricción | Cómo se atiende |
|---|---|
| Datos personales (Ley 1581 de 2012) | El prototipo no guarda datos personales reales; las personas de la demo son inventadas. La página pública no muestra datos de personas |
| No sustituye a SECOP ni al régimen de contratación | Es control previo: complementa lo que ya publica SECOP |
| Todo cambio de topes o asignaciones queda registrado | Bitácora encadenada: cada registro guarda la huella del anterior |
| El control no frena las compras urgentes | Mover el reparto entre rubros es una sola acción de la coordinación, con fecha de hoy y registro |
| La inscripción de proveedores sigue abierta | Un proveedor se puede inscribir en cualquier momento; quien llega tarde entra con un tope menor |

## Lo que el prototipo no hace todavía

- El estado de la demo vive en el navegador de quien la usa; no hay una base de datos compartida para pagos, cupos y bitácora.
- El ingreso con cuentas es simulado: basta elegir una persona.
- RUT y beneficiarios finales son simulados, porque no hay una fuente pública para consultarlos.
- El código de recibido no se envía por SMS: se muestra en el panel de quien compra.
- La lectura con IA cubre facturas; no lee todavía los documentos de inscripción.
