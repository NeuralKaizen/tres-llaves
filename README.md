# Tres Llaves

Repositorio del equipo Tres Llaves para el GovTech Hackathon 2026, reto de Reconstrucción: gasto de la emergencia con control previo.

**Ningún peso de la emergencia se gira sin sus tres llaves.** Cada asignación se paga por entregas, y cada entrega se gira solo cuando giran tres llaves:

1. **Cupo:** hay plata en el rubro y la asignación está aprobada. Cada rubro es un porcentaje del total comprometido por todos los actores; cuando entra o sale plata los topes se recalculan, nunca por debajo de lo ya asignado, y el rubro que se llena se bloquea.
2. **Datos:** el proveedor está validado (existencia legal, RUT, beneficiarios finales, experiencia, antecedentes; quien se inscribe tarde tiene un tope menor) y la factura electrónica es única, con precio dentro de la mediana y sin pasar lo asignado.
3. **Recibido:** quien recibió confirma con un código lo que llegó.

Si una regla frena una llave, el pago se queda en la caja y lo decide una persona. Todo cambio de topes, asignaciones y decisiones queda en una bitácora.

## Páginas

| Ruta | Qué hace |
|---|---|
| `/` | Qué es Tres Llaves, con una entrega en vivo |
| `/tablero` | Total comprometido, cupo dinámico, porcentajes por rubro, cuadre, actores y bitácora |
| `/asignaciones` | Pagos con sus tres llaves, decisiones de una persona y nueva asignación que respeta el cupo |
| `/proveedores` | Inscripción y validación de proveedores |
| `/facturas` | Carga de factura con su recibido y alertas: repetida, sobrecosto, proveedor atípico |
| `/recibidos` | A dónde fue la plata de cada municipio y confirmación de entregas, sin datos personales |

## Ponlo a correr

```bash
pnpm install
pnpm dev   # http://localhost:3020
```

Por ahora la demo usa datos de ejemplo y guarda lo que haces en el navegador, para que se vea entre páginas. Las consultas a la DIAN y al RUES están simuladas, como pide el reto.

Para traer contratos reales de SECOP a ClickHouse (historial de proveedores y precios de referencia), copia `.env.example` a `.env.local`, llena la llave de Croma y los datos de ClickHouse, y corre `pnpm db:setup` y `pnpm ingest`.

## Datos públicos

Datos reales de SECOP, el censo y los decretos para la página de la gente: `GET /api/publico` (contadores), `/api/publico/mapa` (GeoJSON), `/api/publico/municipios`, `/api/publico/municipios/[codigo]` y `/api/publico/contratos`. Funcionan sin llaves porque sirven una foto ya armada; `pnpm publico` la actualiza con Croma. Todo está en [docs/datos-publicos.md](docs/datos-publicos.md).

## Base

Parte de la plantilla abierta [croma-labs/croma-clickhouse](https://github.com/croma-labs/croma-clickhouse) (licencia MIT), compartida por la organización del hackathon. Fotos de dominio público: A1C James Salellas (U.S. Air Force) y Cpl. Lydia Gordon (U.S. Marine Corps).

## Equipo

- [@NeuralKaizen](https://github.com/NeuralKaizen)
- [@jsherrerac](https://github.com/jsherrerac)
- [@LauRamRss](https://github.com/LauRamRss)
- [@mcarenashd](https://github.com/mcarenashd)
