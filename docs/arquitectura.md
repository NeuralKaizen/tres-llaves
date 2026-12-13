# Arquitectura

Tres Llaves es una aplicación de Next.js desplegada en Vercel. Las reglas del control previo son funciones puras de TypeScript; las fuentes externas se consultan desde rutas del servidor, para que ninguna llave llegue al navegador.

## Las partes

```mermaid
flowchart LR
  subgraph Navegador
    UI[Páginas públicas y paneles]
    Estado[(Estado de la demo\nlocalStorage)]
    Reglas[Reglas: cupo, llaves,\nrevisión antes de girar, obra]
    UI --> Reglas
    Reglas <--> Estado
  end

  subgraph Servidor[Rutas del servidor en Vercel]
    Croma["/api/croma"]
    Dian["/api/dian"]
    Factura["/api/factura"]
    Precios["/api/precios"]
    Publico["/api/publico/*"]
  end

  UI --> Croma & Dian & Factura & Precios & Publico

  Croma --> C1[Croma: RUES, SECOP,\nProcuraduría, Contraloría, Contaduría]
  Dian --> C2[Croma: estado de la\nfactura en la DIAN]
  Factura --> Claude[Claude: lee la factura en PDF]
  Precios --> CH[(ClickHouse:\nbase de precios)]
  Publico --> Foto[(Foto de datos reales:\nSECOP, censo, decretos)]
```

| Parte | Dónde está | Qué hace |
|---|---|---|
| Páginas | `src/app/` | Lo público (`/emergencias/...`, `/confirmar`), el portal (`/portal/...`) y los paneles de obra, interventoría y coordinación |
| Reglas del cupo y de las llaves | `src/lib/llaves.ts`, `src/lib/flujos.ts` | Topes por rubro, tope de cada proveedor y los pasos que mueven un pago |
| Revisión antes de girar | `src/lib/giros/` | Vuelve a revisar todo con las tres llaves giradas y lleva la bitácora de giros encadenada con SHA-256 |
| Motor de compras | `src/lib/motor/` | Base de precios, mesa de ofertas con sus alertas y perfil del proveedor |
| Obra | `src/lib/obras/` | Folios diarios, medición de la interventoría, actas, informe semanal y cálculo del avance |
| Estado de la demo | `src/lib/demo.ts`, `src/lib/vista.ts` | Lo que hace cada persona se guarda en su navegador; `vista()` calcula lo que muestran las páginas |
| Datos de ejemplo | `src/lib/datos/` | Las tres emergencias de la demo |
| Datos públicos reales | `src/lib/publico/`, `data/publico/` | Foto de SECOP, censo y decretos, servida por `/api/publico` |

## De dónde sale cada dato

| Dato | Fuente | Si la fuente no responde |
|---|---|---|
| Existencia legal, trayectoria y antecedentes de un NIT | Croma (`/api/croma`) | La revisión dice «simulado» |
| Estado de la factura antes de girar | DIAN vía Croma (`/api/dian`) | Responde «simulado» y así se muestra |
| Precios de referencia | ClickHouse (`/api/precios`) | Copia local de la base (`src/lib/motor/precios-base.json`) |
| Campos de una factura en PDF | Claude (`/api/factura`) | La factura se llena a mano |
| Contratos, censo y decretos | Foto ya armada (`pnpm publico` la actualiza) | No depende de ninguna llave |

## El viaje de un pago

```mermaid
flowchart TD
  N[Necesidad de un municipio] --> Conv[Convocatoria y ofertas]
  Conv -->|precio contra la referencia,\nofertas calcadas, tope del proveedor| Asig[Asignación]
  Asig -->|firma el ordenador del gasto| K1{{Llave de Cupo}}
  Asig --> Fac[Factura del proveedor]
  Fac -->|única, precio pactado,\nsin pasar lo asignado| K2{{Llave de Datos}}
  Asig --> Rec[La junta confirma con su código]
  Rec --> K3{{Llave de Recibido}}
  K1 & K2 & K3 --> Rev[Revisión antes de girar:\nDIAN otra vez, endosos, reclamos]
  Rev -->|todo en orden| Giro[Giro, con su huella en la bitácora]
  Rev -->|algo no cuadra| Freno[Se queda en la caja:\nlo decide una persona]
```

Una regla que frena cualquier llave detiene el pago. Liberarlo o rechazarlo lo decide una persona, con una nota que queda en la bitácora.

## El viaje de una parte de la obra

```mermaid
flowchart LR
  F[Folio diario firmado\npor el contratista] --> M[La interventoría\nmide en el sitio]
  M --> H[Parte terminada]
  H --> J[La junta confirma\ncon su código]
  J --> A[Acta parcial aprobada\npor la interventoría]
  A --> Fa[Factura igual al acta]
  Fa --> G[Giro]
  M --> I[Informe semanal,\narmado desde la bitácora]
  I --> E[La entidad lo recibe]
```

Solo lo medido cuenta como avance, y la plata sale por partes terminadas: no va adelante de la obra.

## Correrlo

```bash
pnpm install
pnpm dev   # http://localhost:3020
```

Sin llaves, la demo funciona con los datos de ejemplo y marca como «simulado» lo que no pudo consultar. Las variables están en `.env.example`.
