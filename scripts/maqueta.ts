// Arma los datos de la maqueta de Colombia de la portada (src/components/inicio/maqueta.tsx) y los deja en
// public/maqueta, para que la portada no dependa de servicios de afuera durante una demo.
//
//   pnpm maqueta
//
// Qué baja:
// - El contorno del país (geoBoundaries, CC0) y los departamentos (IGAC vía geoBoundaries, CC BY 4.0).
// - Los ríos grandes (Natural Earth, dominio público).
// - El relieve: Terrain Tiles de Mapzen en AWS (SRTM, GMTED y ETOPO1), en formato terrarium. El país va a zoom 6
//   (unos 2,4 km por punto) y cada zona de emergencia a zoom 9 (unos 300 m), para cuando la maqueta se acerca.
//
// Qué deja:
// - colombia.json: el contorno, los departamentos y los ríos en píxeles de zoom 6, contados desde la esquina del
//   relieve.
// - colombia.png y zona-<emergencia>.png: la altura de cada punto en metros, guardada en rojo y verde
//   (altura + 1000 = rojo * 256 + verde). Así el navegador la lee sin perder precisión.

import { mkdirSync, writeFileSync } from "node:fs";
import { crc32, deflateSync, inflateSync } from "node:zlib";

const SALIDA = "public/maqueta";
const PAIS_Z = 6;
const ZONA_Z = 9;
const AGENTE = "tres-llaves-maqueta";

const GEOBOUNDARIES = "https://www.geoboundaries.org/api/current/gbOpen/COL";
const TERRARIUM = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium";
const RIOS = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_rivers_lake_centerlines.geojson";

/**
 * El terreno que se ve de cerca en cada emergencia: un cuadro de 1,25 grados centrado en sus municipios
 * (src/lib/datos/coordenadas.ts), con aire alrededor para que se vea la cordillera o el río.
 */
const ZONAS: Record<string, { lon: number; lat: number }> = {
  "terremoto-2026": { lon: -76.575, lat: 5.005 },
  "mojana-2026": { lon: -74.92, lat: 8.49 },
  "atrato-2025": { lon: -76.88, lat: 6.2 },
};
const LADO_ZONA = 1.25;

// ---------------------------------------------------------------------------------------------------------------
// Proyección: Web Mercator en píxeles globales, como los mosaicos

const pixelX = (lon: number, z: number) => ((lon + 180) / 360) * 256 * 2 ** z;
const pixelY = (lat: number, z: number) => {
  const phi = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2) * 256 * 2 ** z;
};

// ---------------------------------------------------------------------------------------------------------------
// PNG: solo lo que se necesita para leer los mosaicos (8 bits, RGB o RGBA, sin entrelazado) y escribir el resultado

function leerPng(buffer: Buffer) {
  let offset = 8;
  let ancho = 0;
  let alto = 0;
  let canales = 3;
  const datos: Buffer[] = [];
  while (offset < buffer.length) {
    const largo = buffer.readUInt32BE(offset);
    const tipo = buffer.toString("ascii", offset + 4, offset + 8);
    const cuerpo = buffer.subarray(offset + 8, offset + 8 + largo);
    if (tipo === "IHDR") {
      ancho = cuerpo.readUInt32BE(0);
      alto = cuerpo.readUInt32BE(4);
      const profundidad = cuerpo[8];
      const color = cuerpo[9];
      if (profundidad !== 8 || (color !== 2 && color !== 6) || cuerpo[12] !== 0) throw new Error(`PNG no soportado: ${profundidad} bits, color ${color}`);
      canales = color === 6 ? 4 : 3;
    } else if (tipo === "IDAT") datos.push(cuerpo);
    else if (tipo === "IEND") break;
    offset += 12 + largo;
  }
  const crudo = inflateSync(Buffer.concat(datos));
  const fila = ancho * canales;
  const pixeles = new Uint8Array(alto * fila);
  for (let y = 0; y < alto; y++) {
    const filtro = crudo[y * (fila + 1)];
    const desde = y * (fila + 1) + 1;
    for (let x = 0; x < fila; x++) {
      const a = x >= canales ? pixeles[y * fila + x - canales] : 0;
      const b = y > 0 ? pixeles[(y - 1) * fila + x] : 0;
      const c = x >= canales && y > 0 ? pixeles[(y - 1) * fila + x - canales] : 0;
      let valor = crudo[desde + x];
      if (filtro === 1) valor += a;
      else if (filtro === 2) valor += b;
      else if (filtro === 3) valor += (a + b) >> 1;
      else if (filtro === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        valor += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      pixeles[y * fila + x] = valor & 255;
    }
  }
  return { ancho, alto, canales, pixeles };
}

function bloque(tipo: string, cuerpo: Buffer) {
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(cuerpo.length);
  const marca = Buffer.concat([Buffer.from(tipo, "ascii"), cuerpo]);
  const control = Buffer.alloc(4);
  control.writeUInt32BE(crc32(marca));
  return Buffer.concat([largo, marca, control]);
}

/** Guarda las alturas en un PNG RGB: altura + 1000 metros, repartida en rojo (alto) y verde (bajo). */
function escribirAlturas(alturas: Float32Array, ancho: number, alto: number) {
  const fila = ancho * 3;
  const crudo = Buffer.alloc(alto * (fila + 1));
  const anterior = new Uint8Array(fila);
  const actual = new Uint8Array(fila);
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      const valor = Math.min(Math.max(Math.round(alturas[y * ancho + x]) + 1000, 0), 65535);
      actual[x * 3] = valor >> 8;
      actual[x * 3 + 1] = valor & 255;
      actual[x * 3 + 2] = 0;
    }
    // Filtro "arriba": el relieve cambia poco de una fila a otra y así comprime mejor
    crudo[y * (fila + 1)] = 2;
    for (let x = 0; x < fila; x++) crudo[y * (fila + 1) + 1 + x] = (actual[x] - anterior[x]) & 255;
    anterior.set(actual);
  }
  const cabecera = Buffer.alloc(13);
  cabecera.writeUInt32BE(ancho, 0);
  cabecera.writeUInt32BE(alto, 4);
  cabecera[8] = 8;
  cabecera[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    bloque("IHDR", cabecera),
    bloque("IDAT", deflateSync(crudo, { level: 9 })),
    bloque("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------------------------------------------
// Relieve: baja los mosaicos que cubren un cuadro y recorta las alturas exactas

async function bajar(url: string) {
  for (let intento = 1; intento <= 3; intento++) {
    const respuesta = await fetch(url, { headers: { "User-Agent": AGENTE } });
    if (respuesta.ok) return Buffer.from(await respuesta.arrayBuffer());
    if (intento === 3) throw new Error(`${respuesta.status} al bajar ${url}`);
  }
  throw new Error(`No se pudo bajar ${url}`);
}

/** Las alturas en metros de un cuadro en píxeles globales [x0, x1) × [y0, y1) a un zoom dado. */
async function relieve(z: number, x0: number, y0: number, x1: number, y1: number) {
  const ancho = x1 - x0;
  const alto = y1 - y0;
  const alturas = new Float32Array(ancho * alto);
  const pedidos: Promise<void>[] = [];
  for (let ty = Math.floor(y0 / 256); ty <= Math.floor((y1 - 1) / 256); ty++) {
    for (let tx = Math.floor(x0 / 256); tx <= Math.floor((x1 - 1) / 256); tx++) {
      pedidos.push(
        bajar(`${TERRARIUM}/${z}/${tx}/${ty}.png`).then((buffer) => {
          const { canales, pixeles } = leerPng(buffer);
          for (let py = 0; py < 256; py++) {
            const gy = ty * 256 + py - y0;
            if (gy < 0 || gy >= alto) continue;
            for (let px = 0; px < 256; px++) {
              const gx = tx * 256 + px - x0;
              if (gx < 0 || gx >= ancho) continue;
              const i = (py * 256 + px) * canales;
              alturas[gy * ancho + gx] = pixeles[i] * 256 + pixeles[i + 1] + pixeles[i + 2] / 256 - 32768;
            }
          }
        }),
      );
    }
  }
  await Promise.all(pedidos);
  return { alturas, ancho, alto };
}

// ---------------------------------------------------------------------------------------------------------------
// Límites: el país y los departamentos, simplificados

type Punto = [number, number];

/** Douglas-Peucker: quita puntos que se desvían menos de `tolerancia` de la línea. */
function simplificar(puntos: Punto[], tolerancia: number): Punto[] {
  if (puntos.length < 3) return puntos;
  // Un anillo cerrado empieza y termina en el mismo punto: se simplifica en dos mitades
  const [px, py] = puntos[0];
  const [ux, uy] = puntos[puntos.length - 1];
  if (px === ux && py === uy && puntos.length > 4) {
    const mitad = Math.floor(puntos.length / 2);
    return [...simplificar(puntos.slice(0, mitad + 1), tolerancia).slice(0, -1), ...simplificar(puntos.slice(mitad), tolerancia)];
  }
  const queda = new Uint8Array(puntos.length);
  queda[0] = 1;
  queda[puntos.length - 1] = 1;
  const pila: [number, number][] = [[0, puntos.length - 1]];
  while (pila.length) {
    const [a, b] = pila.pop() as [number, number];
    const [ax, ay] = puntos[a];
    const [bx, by] = puntos[b];
    const dx = bx - ax;
    const dy = by - ay;
    const largo = Math.hypot(dx, dy) || 1;
    let mayor = 0;
    let cual = -1;
    for (let i = a + 1; i < b; i++) {
      const distancia = Math.abs(dy * (puntos[i][0] - ax) - dx * (puntos[i][1] - ay)) / largo;
      if (distancia > mayor) {
        mayor = distancia;
        cual = i;
      }
    }
    if (cual >= 0 && mayor > tolerancia) {
      queda[cual] = 1;
      pila.push([a, cual], [cual, b]);
    }
  }
  return puntos.filter((_, i) => queda[i]);
}

interface Rasgo {
  properties: { shapeName: string };
  geometry: { type: "Polygon"; coordinates: Punto[][] } | { type: "MultiPolygon"; coordinates: Punto[][][] };
}

async function limites(nivel: "ADM0" | "ADM1") {
  const meta = JSON.parse((await bajar(`${GEOBOUNDARIES}/${nivel}/`)).toString()) as { simplifiedGeometryGeoJSON: string };
  const datos = JSON.parse((await bajar(meta.simplifiedGeometryGeoJSON)).toString()) as { features: Rasgo[] };
  return datos.features;
}

interface RioRasgo {
  properties: { name: string | null; scalerank: number };
  geometry: { type: "LineString"; coordinates: Punto[] } | { type: "MultiLineString"; coordinates: Punto[][] };
}

const poligonos = (rasgo: Rasgo) => (rasgo.geometry.type === "Polygon" ? [rasgo.geometry.coordinates] : rasgo.geometry.coordinates);

// ---------------------------------------------------------------------------------------------------------------

async function main() {
  mkdirSync(SALIDA, { recursive: true });
  const [pais, departamentos] = await Promise.all([limites("ADM0"), limites("ADM1")]);

  // El país continental: el anillo exterior más grande (San Andrés queda fuera de la maqueta)
  const continente = poligonos(pais[0])
    .map((poligono) => poligono[0])
    .sort((a, b) => b.length - a.length)[0];
  const contornoGlobal = continente.map(([lon, lat]): Punto => [pixelX(lon, PAIS_Z), pixelY(lat, PAIS_Z)]);
  const x0 = Math.floor(Math.min(...contornoGlobal.map((p) => p[0]))) - 2;
  const x1 = Math.ceil(Math.max(...contornoGlobal.map((p) => p[0]))) + 2;
  const y0 = Math.floor(Math.min(...contornoGlobal.map((p) => p[1]))) - 2;
  const y1 = Math.ceil(Math.max(...contornoGlobal.map((p) => p[1]))) + 2;
  const local = (punto: Punto): Punto => [Math.round((punto[0] - x0) * 100) / 100, Math.round((punto[1] - y0) * 100) / 100];

  const contorno = simplificar(contornoGlobal, 0.12).map(local);
  const deptos = departamentos
    .filter((rasgo) => !rasgo.properties.shapeName.startsWith("San Andrés"))
    .map((rasgo) => ({
      nombre: rasgo.properties.shapeName,
      anillos: poligonos(rasgo).map((poligono) =>
        simplificar(
          poligono[0].map(([lon, lat]): Punto => [pixelX(lon, PAIS_Z), pixelY(lat, PAIS_Z)]),
          0.25,
        ).map(local),
      ),
    }));

  // Los ríos que pasan por el cuadro del país. `rango` va de 1 (el Amazonas) a 10: de él sale el grosor
  const lon0 = -79.5;
  const lon1 = -66.5;
  const lat0 = -4.5;
  const lat1 = 12.8;
  const rios = (JSON.parse((await bajar(RIOS)).toString()) as { features: RioRasgo[] }).features
    .filter((rasgo) => rasgo.geometry)
    .map((rasgo) => ({
      nombre: rasgo.properties.name ?? "",
      rango: rasgo.properties.scalerank,
      lineas: (rasgo.geometry.type === "LineString" ? [rasgo.geometry.coordinates] : rasgo.geometry.coordinates).filter((linea) =>
        linea.some(([lon, lat]) => lon > lon0 && lon < lon1 && lat > lat0 && lat < lat1),
      ),
    }))
    .filter((rio) => rio.lineas.length > 0)
    .map((rio) => ({
      ...rio,
      lineas: rio.lineas.map((linea) => simplificar(linea.map(([lon, lat]): Punto => [pixelX(lon, PAIS_Z), pixelY(lat, PAIS_Z)]), 0.2).map(local)),
    }));

  console.log(`País: ${x1 - x0} × ${y1 - y0} puntos, contorno de ${contorno.length}, ${deptos.length} departamentos, ${rios.length} ríos`);
  const paisRelieve = await relieve(PAIS_Z, x0, y0, x1, y1);
  writeFileSync(`${SALIDA}/colombia.png`, escribirAlturas(paisRelieve.alturas, paisRelieve.ancho, paisRelieve.alto));

  const zonas: Record<string, { archivo: string; z: number; origen: Punto; ancho: number; alto: number }> = {};
  for (const [id, centro] of Object.entries(ZONAS)) {
    const zx0 = Math.floor(pixelX(centro.lon - LADO_ZONA / 2, ZONA_Z));
    const zx1 = Math.ceil(pixelX(centro.lon + LADO_ZONA / 2, ZONA_Z));
    const zy0 = Math.floor(pixelY(centro.lat + LADO_ZONA / 2, ZONA_Z));
    const zy1 = Math.ceil(pixelY(centro.lat - LADO_ZONA / 2, ZONA_Z));
    const zona = await relieve(ZONA_Z, zx0, zy0, zx1, zy1);
    const archivo = `zona-${id}.png`;
    writeFileSync(`${SALIDA}/${archivo}`, escribirAlturas(zona.alturas, zona.ancho, zona.alto));
    // El origen va en píxeles de zoom 6 contados desde la esquina del país, como todo lo demás
    const escala = 2 ** (ZONA_Z - PAIS_Z);
    zonas[id] = { archivo, z: ZONA_Z, origen: [zx0 / escala - x0, zy0 / escala - y0], ancho: zona.ancho, alto: zona.alto };
    console.log(`Zona ${id}: ${zona.ancho} × ${zona.alto} puntos`);
  }

  const salida = {
    fuente:
      "Contorno: geoBoundaries (CC0). Departamentos: IGAC vía geoBoundaries (CC BY 4.0). Ríos: Natural Earth (dominio público). Relieve: Terrain Tiles de Mapzen en AWS.",
    z: PAIS_Z,
    origen: [x0, y0],
    ancho: x1 - x0,
    alto: y1 - y0,
    contorno,
    departamentos: deptos,
    rios,
    zonas,
  };
  writeFileSync(`${SALIDA}/colombia.json`, JSON.stringify(salida));
  console.log(`Listo en ${SALIDA}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
