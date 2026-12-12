# Datos públicos

Datos reales para la página de la gente: el mapa de dónde se ha contratado por el terremoto, los contadores y las zonas de emergencia. No dependen de la demo de las tres llaves ni de ClickHouse. Las rutas sirven una **foto** ya armada (`src/data/publico/foto.json`), así que funcionan sin llaves ni internet.

**Corte actual:** contratos firmados del 10 de agosto al 7 de diciembre de 2026, consultados en SECOP vía Croma el 12 de diciembre.

## Qué cuenta como gasto del terremoto

Son los contratos publicados en SECOP I y II, firmados desde el 10 de agosto de 2026, cuyo objeto o justificación **mencionan el terremoto o el sismo**. No cuentan los que solo citan la norma de construcción sismo resistente (NSR-10).

Los contratos por **urgencia manifiesta que no dicen para qué emergencia** (pueden ser inundaciones u otras) se muestran aparte y no se suman.

El municipio es el lugar de ejecución que reporta SECOP; si no lo reporta, se usa la ciudad de la entidad.

SECOP no lo tiene todo. El Fondo Milagro contrata como patrimonio autónomo y casi no publica allí, y Transparencia por Colombia, con otro método, identificó más contratos. Por eso conviene decir "lo que muestra SECOP", no "todo lo que se ha gastado".

## Lo que dicen los datos (corte del 7 de diciembre)

| Dato | Valor |
|---|---|
| Contratos que mencionan el terremoto | **1.338**, por **$324.503 millones** |
| En los 16 departamentos de la declaratoria | 1.310, por $315,5 mil millones |
| Contratación directa | **8 de cada 10** contratos, el **85 %** del valor |
| Directos por urgencia manifiesta | 369, por $241,7 mil millones |
| Pagado según SECOP II | **$8,1 mil millones** de $293,1 mil millones contratados (**2,8 %**) en los 1.017 contratos que lo reportan |
| De dónde sale la plata (SECOP II) | $202,5 mil millones son recursos propios de los municipios y departamentos; solo $3,5 mil millones vienen del presupuesto nacional |
| Departamentos | Valle del Cauca $138,2 mil millones (607 contratos), Risaralda $131,8 mil millones (435), Caldas $26,9 mil millones (165) |
| El epicentro | **Chocó: 21 contratos por $3,3 mil millones.** San José del Palmar, donde fue el epicentro, tiene 4 |
| Municipios | Pereira $115,5 mil millones ($281.934 por habitante), Cali $110,4 mil millones, Manizales $17,6 mil millones |
| Aparte | 88 contratos por urgencia manifiesta sin mencionar el sismo, por $46,1 mil millones |

Hay que decir dos cosas con cuidado:

- **"Pagado" es lo que las entidades reportan en SECOP II.** Muchas no lo actualizan a tiempo, así que es un mínimo, no la cifra exacta de lo que se ha pagado.
- **Que Chocó tenga tan pocos contratos** puede significar que allí contrata la Nación o el Fondo Milagro, que no aparecen como contratos del departamento, o que se publica menos. El dato muestra un vacío; no explica por qué.

## Rutas

Todas responden JSON y se pueden llamar desde el navegador.

### `GET /api/publico`

Lo de arriba de la página: `resumen` (todos los contadores de la tabla anterior), `departamentos`, `proveedores` (los 15 con más plata), `semanas` (contratos y valor por semana de firma, para una línea de tiempo), `fuentes`, `definicion`, `contexto` (cifras de la UNGRD, el Gobierno y Transparencia por Colombia, cada una con su fuente) y `zona` (fecha y magnitud del sismo, epicentro, los 16 departamentos y los decretos).

### `GET /api/publico/mapa`

GeoJSON listo para MapLibre, Leaflet o Mapbox: un punto por municipio con contratos (`?todos=1` incluye los 771 municipios de la zona aunque no tengan contratos). Cada punto trae `nombre`, `departamento`, `contratos`, `valor`, `valorPorHabitante`, `directos`, `poblacion`, `ipm`, `enZona`, `masAfectado`, `epicentro` y `proveedorPrincipal`.

```js
// MapLibre
map.addSource("gasto", { type: "geojson", data: "/api/publico/mapa" });
map.addLayer({
  id: "gasto",
  type: "circle",
  source: "gasto",
  paint: {
    "circle-radius": ["interpolate", ["linear"], ["sqrt", ["get", "valor"]], 0, 3, 340000, 28],
    "circle-color": ["case", ["get", "epicentro"], "#c2410c", "#0f5c4d"],
  },
});
```

### `GET /api/publico/municipios`

La lista completa con todos los campos. Filtros:

- `departamento=27` o `departamento=Chocó`
- `zona=1`: solo los de la zona de emergencia.
- `conContratos=1`: solo los que tienen contratos.
- `orden=valor|porHabitante|contratos|poblacion|ipm`

### `GET /api/publico/municipios/[codigo]`

Un municipio por su código DANE (`27660` es San José del Palmar), su departamento y todos sus contratos del terremoto, de mayor a menor valor. Para el panel que se abre al tocar un punto del mapa.

### `GET /api/publico/contratos`

Búsqueda en los contratos. Parámetros:

- `municipio`, `departamento`
- `q`: palabras del objeto, la entidad o el proveedor.
- `directo=1|0`
- `clase=urgencia`: los de urgencia manifiesta sin mención del sismo.
- `orden=fecha|valor`
- `limite` (máximo 500) y `desde`, para paginar.

Responde `{ total, contratos }`. Cada contrato trae su `url` a SECOP para que la gente lo vea en la fuente.


### `GET /api/publico/prueba`

«¿Y si hubiera existido?»: los contratos reales del terremoto pasados por las reglas de Tres Llaves que se pueden comprobar con datos públicos. La calcula `prueba()` en `src/lib/publico/prueba.ts` con los mismos umbrales de la demo (`src/lib/motor/mesa.ts` y `src/lib/motor/perfil.ts`); la página es `/emergencias/terremoto-2026/prueba`.

- `frenado`: contratos que superan el tope por trayectoria del proveedor (tres veces su mayor contrato previo con el Estado, o el mínimo si no tenía ninguno). Solo se aplica a los proveedores de `src/data/publico/trayectoria.json`.
- `justificacion`: contratación directa y compras partidas (la misma entidad al mismo proveedor, tres veces o más en siete días), sin contar lo ya frenado.
- `concentracion` y `noSePuede`: la regla que no se activó y las que SECOP no deja probar.

`trayectoria.json` guarda lo consultado en Croma el 12 de diciembre de 2026 (18 llamadas): por cada proveedor, cuántos contratos tenía en SECOP hasta el 9 de agosto de 2026 y cuál fue el mayor (`secop/contracts-search` con `provider_document`, `to_date` y `sort: value_desc`), y para cuatro de ellos la matrícula en RUES. El criterio está en el propio archivo: los 12 proveedores con más valor en contratación directa y 2 de NIT reciente. Si la foto cambia y entra otro proveedor entre los 12, la página lo lista como «sin consultar» hasta que se agregue aquí.

## Desde el código

En componentes de servidor y rutas se puede leer la foto directo, sin pasar por HTTP:

```ts
import { contratos, foto, municipio, municipios } from "@/lib/publico";
```

**No lo importes en un componente `"use client"`:** pesa 1,5 MB. Desde el navegador usa las rutas.

Para escribir los números como se dicen, en cualquier lado (no carga la foto):

```ts
import { deCadaDiez, fecha, pesos, pesosCortos, porHabitante } from "@/lib/publico/texto";

pesos(324_503_294_011);      // "$324.503 millones"
pesosCortos(324_503_294_011); // "$324,5 mil millones"
pesos(58_290_000_000_000);    // "$58,3 billones"
deCadaDiez(1082, 1338);       // "8 de cada 10"
porHabitante(115_500_000_000, 409_670); // "$281.934 por habitante"
fecha("2026-12-07");          // "7 de diciembre de 2026"
```

## Actualizar los datos

1. Pon `CROMA_API_KEY` en `.env.local`.
2. Corre `pnpm publico`. Trae de nuevo los contratos y el censo, guarda lo crudo en `data/publico/crudo/` y arma la foto. Usa unas 25 llamadas a Croma; el tope por defecto es 60 (`--max-requests`). Si se acaba el tope, no pisa lo que ya había.
3. Corre `pnpm publico:revisar`, que falla si los totales no cuadran.

Para cambiar la forma de la foto sin gastar créditos: `pnpm publico:armar` la vuelve a armar con lo crudo guardado.

## Archivos

| Archivo | Qué es |
|---|---|
| `src/lib/publico/index.ts` | La foto y las funciones para filtrarla |
| `src/lib/publico/tipos.ts` | Los tipos de lo crudo y de la foto |
| `src/lib/publico/clasificar.ts` | Qué contrato cuenta, si es directo y en qué municipio se ejecuta |
| `src/lib/publico/armar.ts` | Arma la foto con lo crudo (función pura) |
| `src/lib/publico/zonas.ts` | Los 16 departamentos, el epicentro y los decretos |
| `src/lib/publico/contexto.ts` | Cifras de contexto con su fuente y fecha |
| `src/lib/publico/texto.ts` | Formatos para la gente |
| `scripts/publico.ts` | Trae de Croma y arma |
| `scripts/publico-revisar.ts` | Revisa que la foto cuadre |
| `data/publico/crudo/` | Lo crudo de Croma: contratos, censo e IPM |
| `src/data/publico/foto.json` | La foto que sirven las rutas |

## Fuentes

- **SECOP I y II** (Colombia Compra Eficiente), vía Croma.
- **Censo Nacional de Población y Vivienda 2018** e **IPM municipal 2018**, del DANE, vía Croma.
- **Decretos 1171, 1261 y 1348 de 2026.**
- **Cifras de contexto:** ver `src/lib/publico/contexto.ts`, cada una con su enlace.
