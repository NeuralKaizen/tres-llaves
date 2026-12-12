# Tres Llaves

Repositorio del equipo Tres Llaves para el GovTech Hackathon 2026, reto de Reconstrucción: gasto de la emergencia con control previo.

**Ningún peso de la emergencia se gira sin sus tres llaves.** Cada asignación se paga por entregas, y cada entrega se gira solo cuando giran tres llaves:

1. **Cupo:** hay plata en el rubro y la asignación está aprobada. Cada rubro es un porcentaje del total comprometido por todos los actores; cuando entra o sale plata los topes se recalculan, nunca por debajo de lo ya asignado, y el rubro que se llena se bloquea.
2. **Datos:** el proveedor está validado (existencia legal, RUT, beneficiarios finales, experiencia, antecedentes; quien se inscribe tarde tiene un tope menor) y la factura electrónica es única, con precio dentro de la mediana y sin pasar lo asignado.
3. **Recibido:** quien recibió confirma con un código lo que llegó.

Si una regla frena una llave, el pago se queda en la caja y lo decide una persona. Todo cambio de topes, asignaciones y decisiones queda en una bitácora.

**El giro.** Cuando giran las tres, la plata todavía no sale: la plataforma vuelve a consultar la factura en la DIAN (vía Croma) y revisa todo otra vez, porque entre la factura y el giro pueden pasar días. Una factura se gira una sola vez; si se endosó, la plata va a su dueño de hoy; si quien compra la reclamó (evento 031), el giro se retiene y lo decide una persona; si llegó menos, se gira solo lo que llegó. Cada giro queda en una bitácora sellada: cada registro guarda la huella del anterior, así que cambiar un monto viejo rompe la cadena y cualquiera lo puede comprobar.

## Para quién es

La plataforma sigue varias emergencias a la vez: en la demo, el terremoto del 10 de agosto y las inundaciones en La Mojana están activas, y las inundaciones del Atrato están cerradas y calificadas.

**Cualquier persona, sin cuenta**

| Ruta | Qué hace |
|---|---|
| `/` | Qué es Tres Llaves, el viaje de un peso con un pago real de la demo y las emergencias en curso |
| `/emergencias` | Todas las emergencias, activas y cerradas |
| `/emergencias/{id}` | Resumen: a dónde va cada peso, qué se frenó, qué falta y los últimos pagos |
| `/emergencias/{id}/plata` | Quién aportó, quién ejecuta y los topes por rubro (cupo dinámico) |
| `/emergencias/{id}/territorio` | Lo que pidió cada municipio y qué falta cubrir |
| `/emergencias/{id}/pagos` | Todos los pagos; cada folio muestra su viaje completo y sus tres llaves |
| `/emergencias/{id}/convocatorias` | Las compras abiertas, con sus ofertas y alertas |
| `/emergencias/{id}/calificacion` | La nota de la emergencia y el reparto con el que arranca la siguiente |
| `/aportar` | Una donación a una necesidad concreta, con código para seguirla |
| `/confirmar` | La junta de acción comunal confirma lo que llegó con su código |

**Con cuenta** (en `/entrar`; en la demo no hay contraseña)

| Panel | Qué hace |
|---|---|
| `/coordinacion` | Decide los pagos frenados, reparte los porcentajes por rubro, registra aportes, revisa los giros y sus alertas y lleva la bitácora |
| `/compras` | Quien compra (Fondo, gobernación, fundación, cooperación): publica convocatorias, compara ofertas, asigna y firma el cupo |
| `/proveedor` | Se inscribe (su tope depende de cuándo lo hace), se postula, sube facturas y ve cuándo le pagan |

## Ponlo a correr

```bash
pnpm install
pnpm dev   # http://localhost:3020
```

Por ahora la demo usa datos de ejemplo y guarda lo que haces en el navegador, para que se vea entre páginas. Las consultas a la DIAN y al RUES están simuladas, como pide el reto.

Para traer contratos reales de SECOP a ClickHouse (historial de proveedores y precios de referencia), copia `.env.example` a `.env.local`, llena la llave de Croma y los datos de ClickHouse, y corre `pnpm db:setup` y `pnpm ingest`.

## Giros

La revisión de antes de girar, las alertas y la bitácora sellada están en `src/lib/giros/`; `POST /api/dian` consulta una factura real en la DIAN vía Croma. Cómo probarlo en la demo: [docs/giros.md](docs/giros.md).

## Datos abiertos (OCDS)

Todas las contrataciones salen en el Estándar de Datos de Contrataciones Abiertas (OCDS 1.1), el mismo del SECOP: `GET /api/ocds` y `/api/ocds/{id}`, validados contra el esquema oficial. Cada asignación es un proceso; sus entregas, sus tres llaves y sus giros van en la implementación del contrato. Desde Coordinación → Giros se descarga con lo que pasó en la demo. Todo en [docs/datos-abiertos.md](docs/datos-abiertos.md).

## Datos públicos

Datos reales de SECOP, el censo y los decretos para la página de la gente: `GET /api/publico` (contadores), `/api/publico/mapa` (GeoJSON), `/api/publico/municipios`, `/api/publico/municipios/[codigo]` y `/api/publico/contratos`. Funcionan sin llaves porque sirven una foto ya armada; `pnpm publico` la actualiza con Croma. Todo está en [docs/datos-publicos.md](docs/datos-publicos.md).

## Base

Parte de la plantilla abierta [croma-labs/croma-clickhouse](https://github.com/croma-labs/croma-clickhouse) (licencia MIT), compartida por la organización del hackathon. Las fotos son reales, de Wikimedia Commons con licencia libre; sus autores están en `/creditos` y en `public/fotos/CREDITOS.md`.

## Equipo

- [@NeuralKaizen](https://github.com/NeuralKaizen)
- [@jsherrerac](https://github.com/jsherrerac)
- [@LauRamRss](https://github.com/LauRamRss)
- [@mcarenashd](https://github.com/mcarenashd)
