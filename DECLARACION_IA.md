# Declaración de uso de inteligencia artificial: Tres Llaves

Prototipo del GovTech Hackathon 2026, reto «Gasto de la emergencia con control previo». Este documento dice dónde hay inteligencia artificial en el producto, dónde no la hay y qué es simulado.

## Dónde sí hay IA

**Lectura de facturas en PDF.** Cuando un proveedor sube su factura, la ruta `POST /api/factura` se la pasa a Claude (`claude-opus-5-5`, de Anthropic) para que extraiga los campos: número, fecha, CUFE, NIT, productos, cantidades y precios. El modelo solo lee. Lo que devuelve pasa por un esquema fijo y por una limpieza antes de llegar al formulario, el proveedor lo ve y lo puede corregir, y las reglas de la llave de Datos deciden con esos campos. El modelo no aprueba, no frena y no gira ningún pago. Sin `ANTHROPIC_API_KEY` la ruta no lee nada y la factura se llena a mano.

**Construcción.** Parte del código y de los textos se escribió con asistentes de programación con IA (Claude Code) y lo revisó el equipo.

## Dónde no hay IA

Las decisiones del control previo son reglas fijas que cualquiera puede leer en el código y que dan siempre el mismo resultado con los mismos datos:

- El cupo dinámico y los topes por rubro (`src/lib/llaves.ts`).
- El tope de cada proveedor según cuándo se inscribió, cuándo se constituyó y su trayectoria en SECOP, compartido entre empresas con el mismo representante legal.
- La comparación de precios contra la mediana y el techo de la base de precios (`src/lib/motor/precios.ts`).
- Las alertas de la mesa de ofertas: ofertas calcadas, concentración, compra partida, empresas del mismo dueño (`src/lib/motor/mesa.ts`).
- La revisión de antes de girar y la bitácora sellada con SHA-256 (`src/lib/giros/`).

**«Jev» no es un modelo de IA.** Es el nombre que la demo le da a una comparación de palabras clave entre lo que una empresa dice vender y la actividad económica registrada. El porcentaje que muestra sale de esa comparación y, en las empresas de ejemplo, es simulado.

## Qué es real y qué es simulado

| Qué | En la demo |
| --- | --- |
| RUES, perfil en SECOP, Procuraduría, Contaduría y Contraloría de un NIT real | Consulta en vivo a través de Croma (`/api/croma`), si hay `CROMA_API_KEY` |
| Estado de una factura en la DIAN antes de girar | Consulta en vivo a través de Croma (`/api/dian`); sin llave responde «simulado» y así se muestra |
| Base de precios | ClickHouse (`/api/precios`), con respaldo local si no responde |
| Contratos, censo y decretos de la página pública | Foto de datos reales (`src/lib/publico/`) |
| Emergencias, aportes, proveedores de ejemplo, entregas y juntas | Datos de ejemplo inventados. Sus revisiones dicen «simulado» en la fuente |
| RUT y beneficiarios finales | Simulados: no hay una fuente pública para consultarlos |
| SMS con el código de recibido | No se envía. El código se muestra en el panel de quien compra |
| Ingreso con cuentas | Simulado: basta con elegir una cuenta |

## Supervisión humana

- Una regla que frena una llave detiene el pago. Liberarlo o rechazarlo lo decide una persona, con una nota que queda en la bitácora.
- Quien asigna una compra no aprueba su cupo: lo firma otra cuenta, el ordenador del gasto.
- Todo cambio de topes, asignación, alerta y decisión queda en una bitácora encadenada que cualquiera puede verificar.

## Datos personales

El prototipo no guarda datos personales reales. Las personas de los datos de ejemplo son inventadas. De una consulta en vivo se usa el nombre y el documento del representante legal que publica el RUES, solo para revisar antecedentes y para saber si dos empresas son del mismo dueño; en una versión real eso pide la autorización del proveedor al inscribirse (Ley 1581 de 2012). Los PDF que se envían a Claude son facturas de empresas; no se guardan en el servidor.

## Límites

- La lectura de facturas puede equivocarse en un campo. Por eso el proveedor revisa lo leído y la DIAN, no el modelo, dice si la factura existe.
- Las alertas de precio dependen de que la base de precios cubra el producto. Si no lo cubre, la oferta no pasa en verde: asignar pide una justificación escrita.
- Es un prototipo: el estado de la demo vive en el navegador de quien la usa.

Licencia MIT. Última actualización: 12 de diciembre de 2026. Equipo Tres Llaves.
