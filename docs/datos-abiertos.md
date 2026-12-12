# Datos abiertos: OCDS

Tres Llaves publica sus contrataciones en el [Estándar de Datos de Contrataciones Abiertas](https://standard.open-contracting.org/latest/es/) (OCDS 1.1), el mismo formato en que Colombia Compra Eficiente publica el SECOP. Así cualquier herramienta que ya lea el SECOP en OCDS (veedurías, periodistas, la Contraloría, el Data Review Tool de Open Contracting) puede leer también lo que pasa en una emergencia, con sus tres llaves y sus giros.

## Rutas

| Ruta | Qué devuelve |
|---|---|
| `GET /api/ocds` | Un paquete de releases con todas las emergencias |
| `GET /api/ocds/{id}` | Una emergencia (`terremoto-2026`, `mojana-2026`, `atrato-2025`) |
| `?descargar=1` | Lo mismo, como archivo para descargar |

Las rutas sirven los **datos de ejemplo**. Lo que se hace en la demo vive en el navegador: para descargarlo con esos cambios, usa **Coordinación → Giros → Descargar en OCDS**. Las dos salen de la misma función, `paqueteOcds` en `src/lib/ocds/index.ts`.

## Cómo se traduce

Cada asignación es un proceso de contratación, con su `ocid`: `{prefijo}-{TER|MOJ|ATR}-{id de la asignación}`. Las convocatorias que nadie ha asignado salen como releases con solo `tender`.

| Tres Llaves | OCDS |
|---|---|
| La necesidad del municipio y el rubro | `planning.rationale` y `planning.budget` (el monto es el tope del rubro hoy, con el cupo dinámico) |
| La convocatoria y sus ofertas | `tender`, con `procurementMethod: "selective"` (solo proveedores validados), `tenderers` y `numberOfTenderers` |
| La oferta elegida | `awards` y `contracts` |
| Quien compra | `buyer`, con los roles `buyer`, `procuringEntity` y `payer` |
| El proveedor | `parties`, con identificador `CO-NIT` (el NIT sin dígito de verificación, como pide [org-id.guide](https://org-id.guide/list/CO-NIT)) |
| Cada entrega | Un hito `delivery`: `met`, `partiallyMet` si llegó menos o `scheduled` |
| Cada una de las tres llaves | Un hito `approval` con el estado de la llave (`met`, `notMet`, `scheduled`) y sus revisiones con su fuente en `description` |
| El giro | Un hito `payment` y, si salió la plata, una `transaction` con el comprobante, el pagador y quien recibió: si la factura se endosó, el `payee` es el dueño de hoy y no el proveedor |
| La factura electrónica | Un documento de la implementación, con el CUFE |

Montos en pesos enteros (`COP`); la demo los guarda en millones. Las fechas que la demo guarda como días van al mediodía de Bogotá (`-05:00`).

## Validado

El paquete se validó contra el esquema oficial `release-package-schema.json` de OCDS 1.1.5 (repositorio [open-contracting/standard](https://github.com/open-contracting/standard), rama 1.1), con los formatos de fecha activados. Resultado: cero errores. Además se revisó que no haya `ocid` repetidos, que ningún `id` de release sea igual a su `ocid`, que todo `buyer`, `supplier`, `tenderer`, `payer` y `payee` exista en `parties`, y que los roles, tipos de hito y tipos de documento estén en las listas de códigos del estándar. Se probó con los datos de ejemplo (33 releases, 49 giros) y con una demo en curso (un giro a una factura endosada y uno retenido por reclamo).

## Pendiente

- **El prefijo del `ocid`.** `ocds-tl0000` es de mentira: antes de publicar en serio hay que registrarlo escribiendo a data@open-contracting.org. Se cambia con la variable `OCDS_PREFIX`.
- **Lo de la demo, en el servidor.** Mientras la demo guarde todo en el navegador, `/api/ocds` solo tiene los datos de ejemplo.
- **Clasificación de los ítems.** El SECOP usa UNSPSC; aquí no se pone código porque los ítems de la demo no lo traen, y es mejor no ponerlo que inventarlo.
