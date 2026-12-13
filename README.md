# Tres Llaves

Repositorio del equipo Tres Llaves para el GovTech Hackathon 2026, reto de Reconstrucción: gasto de la emergencia con control previo.

- **Prototipo en línea:** https://tres-llaves.vercel.app
- **Recorrido de la demo, paso a paso:** [docs/demo.md](docs/demo.md)
- **Cómo responde a cada criterio del reto:** [docs/rubrica.md](docs/rubrica.md)
- **Arquitectura:** [docs/arquitectura.md](docs/arquitectura.md) · **Capturas:** [docs/capturas](docs/capturas/README.md) · **Uso de IA:** [DECLARACION_IA.md](DECLARACION_IA.md)

![La emergencia del terremoto del 10 de agosto: comprometido, girado y frenado](docs/capturas/02-emergencia.jpg)

**Ningún peso de la emergencia se gira sin sus tres llaves.** Cada asignación se paga por entregas, y cada entrega se gira solo cuando giran tres llaves:

1. **Cupo:** hay plata en el rubro y la asignación está aprobada. Cada rubro es un porcentaje del total comprometido por todos los actores; cuando entra o sale plata los topes se recalculan, nunca por debajo de lo ya asignado, y el rubro que se llena se bloquea.
2. **Datos:** el proveedor está validado (existencia legal, RUT, beneficiarios finales, experiencia, antecedentes; quien se inscribe tarde tiene un tope menor) y la factura electrónica es única y cobra el precio pactado al asignar, sin pasar lo asignado. El precio se compara con la referencia del mercado antes, cuando se eligen las ofertas.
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
| `/emergencias/{id}/obra` | La obra de reconstrucción: plata invertida, avance medido, cronograma y fotos de la última jornada |
| `/emergencias/{id}/mapa` | El mapa: lo asignado y lo girado por municipio |
| `/emergencias/{id}/convocatorias` | Las compras abiertas, con sus ofertas y alertas |
| `/emergencias/{id}/calificacion` | La nota de la emergencia y el reparto con el que arranca la siguiente |
| `/aportar` | Una donación a una necesidad concreta, con código para seguirla |
| `/confirmar` | La junta de acción comunal confirma lo que llegó con su código |

**Con cuenta** (en `/portal`; en la demo se entra eligiendo una persona de la lista)

| Panel | Quién | Qué hace |
|---|---|---|
| `/portal/financiador` | Fondo, cooperación, empresas | Ve a dónde fue su plata y cada pago que la usó |
| `/portal/ejecutor` | Quien compra y el ordenador del gasto | Publica lo que falta, compara ofertas, asigna y firma el cupo; sigue sus pagos, sus proveedores y sus obras |
| `/portal/proveedor` | Proveedor | Se inscribe con su NIT (su tope depende de cuándo lo hace), se postula, factura y ve cuándo le pagan |
| `/proveedor/obra` | Contratista de obra | Firma el folio de cada día, responde las anotaciones y presenta actas y facturas |
| `/interventoria` | Interventoría | Mide en el sitio lo que el contratista reportó, aprueba actas y firma el informe semanal |
| `/coordinacion` | Coordinación de la emergencia | Decide los pagos frenados, reparte los porcentajes por rubro, registra aportes, revisa los giros y lleva la bitácora |

## La obra, día a día

Una obra de reconstrucción se paga por partes terminadas, y cada parte pasa por las mismas tres llaves. En la demo es la reconstrucción del puesto de salud de Nóvita.

1. **El contratista firma un folio cada día** (`/proveedor/obra`): qué se hizo, con quién, con qué, el clima y las fotos. Un día sin folio no se puede llenar después y queda a la vista.
2. **La interventoría mide en el sitio** (`/interventoria`): solo lo que mide cuenta como avance. Puede dejar anotaciones con plazo, que el contratista responde por escrito.
3. **La junta confirma cada parte terminada** con su código, en `/confirmar`.
4. **Con el acta aprobada y una factura igual al acta, se gira.** La plata no va adelante de la obra.
5. **El informe semanal se arma solo** con lo que quedó en la bitácora (`/interventoria/informe`); la interventoría escribe su concepto y lo firma, y la entidad lo recibe en `/compras/obras`.
6. **Cualquier persona lo ve** en `/emergencias/{id}/obra`: plata invertida, avance medido, cronograma y las fotos de la última jornada.

El modelo y las reglas están en `src/lib/obras/`.

## Ponlo a correr

```bash
pnpm install
pnpm dev   # http://localhost:3020
```

Para revisar antes de subir un cambio:

```bash
pnpm typecheck && pnpm lint
npx tsx --test src/lib/obras/junta.test.ts
```

Por ahora la demo usa datos de ejemplo y guarda lo que haces en el navegador, para que se vea entre páginas. Las consultas a la DIAN y al RUES están simuladas, como pide el reto.

Para traer contratos reales de SECOP a ClickHouse (historial de proveedores y precios de referencia), copia `.env.example` a `.env.local`, llena la llave de Croma y los datos de ClickHouse, y corre `pnpm db:setup` y `pnpm ingest`.

## Giros

La revisión de antes de girar, las alertas y la bitácora sellada están en `src/lib/giros/`; `POST /api/dian` consulta una factura real en la DIAN vía Croma. Cómo probarlo en la demo: [docs/giros.md](docs/giros.md).

## Datos públicos

Datos reales de SECOP, el censo y los decretos para la página de la gente: `GET /api/publico` (contadores), `/api/publico/mapa` (GeoJSON), `/api/publico/municipios`, `/api/publico/municipios/[codigo]` y `/api/publico/contratos`. Funcionan sin llaves porque sirven una foto ya armada; `pnpm publico` la actualiza con Croma. Todo está en [docs/datos-publicos.md](docs/datos-publicos.md).

## Documentos

| Documento | Qué tiene |
|---|---|
| [docs/demo.md](docs/demo.md) | El recorrido de la demo: qué abrir, con qué cuenta y qué debe pasar |
| [docs/rubrica.md](docs/rubrica.md) | Cómo responde el prototipo a cada criterio y a las seis piezas del reto |
| [docs/arquitectura.md](docs/arquitectura.md) | Las partes del sistema, de dónde salen los datos y cómo viaja un pago |
| [docs/capturas](docs/capturas/README.md) | Capturas de las pantallas principales |
| [docs/giros.md](docs/giros.md) | La revisión de antes de girar y la bitácora sellada |
| [docs/datos-publicos.md](docs/datos-publicos.md) | Los datos reales de SECOP, el censo y los decretos |
| [DECLARACION_IA.md](DECLARACION_IA.md) | Dónde hay inteligencia artificial, dónde no y qué es simulado |
| [docs/proceso](docs/proceso/) | Notas de diseño del equipo durante el hackathon |

## Base

Parte de la plantilla abierta [croma-labs/croma-clickhouse](https://github.com/croma-labs/croma-clickhouse) (licencia MIT), compartida por la organización del hackathon. Las fotos son reales, de Wikimedia Commons con licencia libre; sus autores están en `/creditos` y en `public/fotos/CREDITOS.md`.

## Equipo

- [@NeuralKaizen](https://github.com/NeuralKaizen)
- [@jsherrerac](https://github.com/jsherrerac)
- [@LauRamRss](https://github.com/LauRamRss)
- [@mcarenashd](https://github.com/mcarenashd)
