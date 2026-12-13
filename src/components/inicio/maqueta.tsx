"use client";

import { contours } from "d3-contour";
import type { MotionValue } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";

import { MESA, alzada, caida as caer, momento, type Momento } from "./guion";

/*
 * La maqueta de papel de Colombia, sobre la mesa. Cada hoja es una franja de altura cortada del relieve real (más
 * juntas abajo, para que el Llano y la Amazonía también tengan forma) y la de abajo lleva tallados los ríos y los
 * límites de los departamentos. Cada emergencia es un alfiler. En su parada, la pieza de esa zona se levanta de la
 * maqueta con hojas más finas y un alfiler por municipio. El scroll lo mueve todo según el guion (guion.ts).
 *
 * Unidades: un píxel de zoom 6 es una unidad (2,4 km en el ecuador). x crece al oriente, z al sur y y hacia arriba.
 * Los datos los arma `pnpm maqueta` en public/maqueta.
 */

const RUTA = "/maqueta";
/** Las alturas (m) donde empieza cada hoja del país. */
const CORTES_PAIS = [80, 180, 320, 550, 900, 1400, 2000, 2700, 3500];
/** Las de una pieza: más finas, porque se ve de cerca. */
const CORTES_ZONA = [20, 60, 150, 300, 500, 800, 1200, 1700, 2300, 3000, 3700];
const BASE = 4;
const HOJA = 2.6;
const BASE_ZONA = 2.4;
const HOJA_ZONA = 1.05;
/** A qué altura flota la base de una pieza levantada. */
const ALZA = 52;
const FOV = 26;
const MAX_CALORES = 6;
/** De dónde viene la luz: del noroccidente y alta, para que cada hoja eche sombra sobre la de abajo. */
const LUZ = new THREE.Vector3(-0.45, 0.8, -0.4).normalize();

/** El color de cada altura: los verdes de la marca, de las tierras bajas al papel de las cumbres. */
const TINTES: [number, THREE.Color][] = (
  [
    [0, "#0d453f"],
    [150, "#13574f"],
    [450, "#1b6f65"],
    [1100, "#4c8a7e"],
    [2000, "#98bfb6"],
    [3000, "#d9e9e5"],
    [3800, "#f6f8f4"],
  ] as const
).map(([metros, hex]) => [metros, new THREE.Color(hex)]);

function tinte(metros: number) {
  for (let i = 1; i < TINTES.length; i++) {
    const [hasta, color] = TINTES[i];
    const [desde, antes] = TINTES[i - 1];
    if (metros <= hasta) return antes.clone().lerp(color, (metros - desde) / (hasta - desde));
  }
  return TINTES[TINTES.length - 1][1].clone();
}

type Punto = [number, number];

interface Zona {
  archivo: string;
  z: number;
  origen: Punto;
  ancho: number;
  alto: number;
}

interface Datos {
  z: number;
  origen: Punto;
  ancho: number;
  alto: number;
  contorno: Punto[];
  departamentos: { nombre: string; anillos: Punto[][] }[];
  rios: { nombre: string; rango: number; lineas: Punto[][] }[];
  zonas: Record<string, Zona>;
}

interface Alturas {
  alturas: Float32Array;
  ancho: number;
  alto: number;
}

/** Un alfiler. `zona` es null si va clavado en el país, o el id de la emergencia en cuya pieza va. */
export interface Alfiler {
  id: string;
  lon: number;
  lat: number;
  zona: string | null;
  /** Rojo si a ese lugar le falta algo; blanco si ya cerró. */
  falta: boolean;
}

/** Una mancha cálida sobre el papel, alrededor de donde falta ayuda. */
export interface Calor {
  lon: number;
  lat: number;
  /** Radio en kilómetros. */
  radio: number;
  /** De 0 a 1. */
  fuerza: number;
}

export type EstadoMaqueta = "cargando" | "listo" | "error";

interface Props {
  /** Las emergencias en el orden del recorrido: la primera es el encuadre 1. */
  emergencias: string[];
  alfileres: Alfiler[];
  calores: Record<string, Calor>;
  caloresZona: Record<string, Calor[]>;
  etiqueta: (alfiler: Alfiler) => ReactNode;
  ficha: (emergencia: string) => ReactNode;
  /** El alfiler que se resalta: su cabeza crece. */
  resaltado: string | null;
  /** El scroll del guion, en píxeles. */
  avance: MotionValue<number>;
  /** De 0 a 1 mientras la hoja sube: hasta que llega, la maqueta se ve plana desde arriba. */
  llegada: MotionValue<number>;
  onEstado: (estado: EstadoMaqueta) => void;
}

/* ---------- Datos ---------- */

const pixel = (lon: number, lat: number, z: number): Punto => {
  const phi = (lat * Math.PI) / 180;
  const n = 256 * 2 ** z;
  return [((lon + 180) / 360) * n, ((1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2) * n];
};

async function leerAlturas(url: string): Promise<Alturas> {
  const respuesta = await fetch(url);
  if (!respuesta.ok) throw new Error(`${respuesta.status} ${url}`);
  const imagen = await createImageBitmap(await respuesta.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  const { width: ancho, height: alto } = imagen;
  const lienzo = document.createElement("canvas");
  lienzo.width = ancho;
  lienzo.height = alto;
  const contexto = lienzo.getContext("2d", { willReadFrequently: true });
  if (!contexto) throw new Error("Sin canvas 2D");
  contexto.drawImage(imagen, 0, 0);
  imagen.close();
  const { data } = contexto.getImageData(0, 0, ancho, alto);
  const alturas = new Float32Array(ancho * alto);
  for (let i = 0; i < alturas.length; i++) alturas[i] = Math.max(data[i * 4] * 256 + data[i * 4 + 1] - 1000, 0);
  return { alturas, ancho, alto };
}

/** Un desenfoque suave (cajas de 3 × 3): las hojas salen con bordes de papel cortado, no en escalera. */
function suavizar({ alturas, ancho, alto }: Alturas, pasadas: number): Alturas {
  let actual = alturas;
  for (let pasada = 0; pasada < pasadas; pasada++) {
    const siguiente = new Float32Array(actual.length);
    for (let y = 0; y < alto; y++) {
      for (let x = 0; x < ancho; x++) {
        let suma = 0;
        let cuenta = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy;
          if (yy < 0 || yy >= alto) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            if (xx < 0 || xx >= ancho) continue;
            suma += actual[yy * ancho + xx];
            cuenta++;
          }
        }
        siguiente[y * ancho + x] = suma / cuenta;
      }
    }
    actual = siguiente;
  }
  return { alturas: actual, ancho, alto };
}

function alturaEn({ alturas, ancho, alto }: Alturas, x: number, y: number) {
  const cx = Math.min(Math.max(x, 0), ancho - 1.001);
  const cy = Math.min(Math.max(y, 0), alto - 1.001);
  const x0 = Math.floor(cx);
  const y0 = Math.floor(cy);
  const fx = cx - x0;
  const fy = cy - y0;
  const a = alturas[y0 * ancho + x0];
  const b = alturas[y0 * ancho + x0 + 1];
  const c = alturas[(y0 + 1) * ancho + x0];
  const d = alturas[(y0 + 1) * ancho + x0 + 1];
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}

/** Cuántas hojas hay debajo de un punto con esa altura. */
const hojasBajo = (metros: number, cortes: number[]) => cortes.filter((corte) => metros >= corte).length;

/* ---------- Geometría ---------- */

/** Douglas-Peucker para anillos cerrados: quita puntos que se desvían menos de `tolerancia`. */
function simplificar(puntos: Punto[], tolerancia: number): Punto[] {
  if (puntos.length < 4) return puntos;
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

const area = (anillo: Punto[]) => {
  let suma = 0;
  for (let i = 0; i < anillo.length; i++) {
    const [x1, y1] = anillo[i];
    const [x2, y2] = anillo[(i + 1) % anillo.length];
    suma += x1 * y2 - x2 * y1;
  }
  return Math.abs(suma) / 2;
};

/** Las hojas de un relieve: un polígono (con huecos) por cada corte. Lo que queda por fuera vale -1. */
function cortar(relieve: Alturas, cortes: number[], tolerancia: number, minima: number) {
  const generador = contours().size([relieve.ancho, relieve.alto]).thresholds(cortes);
  return generador(Array.from(relieve.alturas)).map((capa) => ({
    metros: capa.value,
    poligonos: capa.coordinates
      .map((poligono) => {
        const [exterior, ...huecos] = poligono.map((anillo) => simplificar(anillo as Punto[], tolerancia));
        // Un polígono muy chico se va entero; un hueco muy chico se tapa
        if (!exterior || exterior.length < 4 || area(exterior) < minima) return null;
        return [exterior, ...huecos.filter((hueco) => hueco.length >= 4 && area(hueco) >= minima)];
      })
      .filter((poligono): poligono is Punto[][] => poligono !== null),
  }));
}

function formas(poligonos: Punto[][][]) {
  const vector = (anillo: Punto[]) => {
    const puntos = anillo.map(([x, y]) => new THREE.Vector2(x, -y));
    if (puntos.length > 1 && puntos[0].equals(puntos[puntos.length - 1])) puntos.pop();
    return puntos;
  };
  return poligonos.map(([exterior, ...huecos]) => {
    const forma = new THREE.Shape(vector(exterior));
    forma.holes = huecos.map((hueco) => new THREE.Path(vector(hueco)));
    return forma;
  });
}

/** Una hoja de papel: los polígonos extruidos una unidad hacia arriba. Su grosor se pone con `scale.z`. */
function hoja(poligonos: Punto[][][], materiales: THREE.Material[]) {
  const geometria = new THREE.ExtrudeGeometry(formas(poligonos), { depth: 1, bevelEnabled: false, curveSegments: 1 });
  const malla = new THREE.Mesh(geometria, materiales);
  malla.rotation.x = -Math.PI / 2;
  malla.castShadow = true;
  malla.receiveShadow = true;
  return malla;
}

/** Los ríos y los límites, pintados en una textura del tamaño del país: rojo es río, verde es límite. */
function trazos(datos: Datos) {
  const escala = 4;
  const lienzo = document.createElement("canvas");
  lienzo.width = datos.ancho * escala;
  lienzo.height = datos.alto * escala;
  const contexto = lienzo.getContext("2d");
  if (!contexto) throw new Error("Sin canvas 2D");
  contexto.scale(escala, escala);
  contexto.lineJoin = "round";
  contexto.lineCap = "round";
  contexto.globalCompositeOperation = "lighter";
  contexto.strokeStyle = "rgb(0,255,0)";
  contexto.lineWidth = 0.32;
  for (const departamento of datos.departamentos) {
    for (const anillo of departamento.anillos) {
      contexto.beginPath();
      anillo.forEach(([x, y], i) => (i ? contexto.lineTo(x, y) : contexto.moveTo(x, y)));
      contexto.closePath();
      contexto.stroke();
    }
  }
  contexto.strokeStyle = "rgb(255,0,0)";
  for (const rio of datos.rios) {
    contexto.lineWidth = 0.4 + Math.max(10 - rio.rango, 0) * 0.13;
    for (const linea of rio.lineas) {
      contexto.beginPath();
      linea.forEach(([x, y], i) => (i ? contexto.lineTo(x, y) : contexto.moveTo(x, y)));
      contexto.stroke();
    }
  }
  const textura = new THREE.CanvasTexture(lienzo);
  textura.flipY = false;
  textura.colorSpace = THREE.NoColorSpace;
  textura.anisotropy = 8;
  return textura;
}

/** Lo que comparten todas las hojas de arriba: los trazos y dónde caen. */
interface Comunes {
  uTrazos: { value: THREE.Texture };
  uOrigen: { value: THREE.Vector2 };
  uTam: { value: THREE.Vector2 };
  uRio: { value: THREE.Color };
  uTintaClara: { value: THREE.Color };
  uTintaOscura: { value: THREE.Color };
  uCalorColor: { value: THREE.Color };
  uVeloColor: { value: THREE.Color };
}

interface Manchas {
  /** De 0 a 1: cuánto se apaga este grupo hacia el color de la mesa, para que resalte lo que se mira. */
  uVelo: { value: number };
  uCalor: { value: THREE.Vector4[] };
  uCalores: { value: number };
}

const manchas = (): Manchas => ({ uVelo: { value: 0 }, uCalor: { value: Array.from({ length: MAX_CALORES }, () => new THREE.Vector4()) }, uCalores: { value: 0 } });

/** El papel: color mate y, en la cara de arriba, los ríos, los límites y las manchas de calor. */
function papel(color: THREE.Color, comunes: Comunes, calor: Manchas) {
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.95, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, comunes, calor);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vMapa;\nvarying float vArriba;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvMapa = (modelMatrix * vec4(transformed, 1.0)).xz;\nvArriba = normalize(mat3(modelMatrix) * objectNormal).y;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform sampler2D uTrazos;
        uniform vec2 uOrigen;
        uniform vec2 uTam;
        uniform vec3 uRio;
        uniform vec3 uTintaClara;
        uniform vec3 uTintaOscura;
        uniform vec3 uCalorColor;
        uniform vec3 uVeloColor;
        uniform float uVelo;
        uniform vec4 uCalor[${MAX_CALORES}];
        uniform int uCalores;
        varying vec2 vMapa;
        varying float vArriba;`,
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        if (vArriba > 0.5) {
          for (int i = 0; i < ${MAX_CALORES}; i++) {
            if (i >= uCalores) break;
            float d = distance(vMapa, uCalor[i].xy) / uCalor[i].z;
            diffuseColor.rgb = mix(diffuseColor.rgb, uCalorColor, exp(-d * d * 2.4) * uCalor[i].w * 0.6);
          }
          vec4 trazo = texture2D(uTrazos, (vMapa - uOrigen) / uTam);
          float claro = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
          diffuseColor.rgb = mix(diffuseColor.rgb, claro > 0.25 ? uTintaOscura : uTintaClara, trazo.g * 0.3);
          diffuseColor.rgb = mix(diffuseColor.rgb, uRio, min(trazo.r * 1.15, 1.0) * 0.9);
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, uVeloColor, uVelo);`,
      );
  };
  material.customProgramCacheKey = () => "papel";
  return material;
}

/** El canto de una hoja: el mismo papel, un poco más oscuro. */
const canto = (color: THREE.Color, comunes: Comunes, calor: Manchas) => papel(color.clone().multiplyScalar(0.86), comunes, calor);

/* ---------- Alfileres ---------- */

function alfiler(tam: number, falta: boolean) {
  const grupo = new THREE.Group();
  const largo = 13 * tam;
  const aguja = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2 * tam, 0.2 * tam, largo, 8),
    new THREE.MeshStandardMaterial({ color: "#9aa19d", metalness: 0.55, roughness: 0.38 }),
  );
  aguja.position.y = largo / 2;
  const cabeza = new THREE.Mesh(
    new THREE.SphereGeometry(2.1 * tam, 28, 18),
    new THREE.MeshStandardMaterial({ color: falta ? "#c4473a" : "#f4f4f1", roughness: 0.32, metalness: 0.05 }),
  );
  cabeza.position.y = largo + 1.5 * tam;
  for (const parte of [aguja, cabeza]) {
    parte.castShadow = true;
    parte.receiveShadow = true;
  }
  grupo.add(aguja, cabeza);
  return { grupo, cabeza, alto: largo + 3.6 * tam };
}

/* ---------- Cámara ---------- */

interface Encuadre {
  objetivo: THREE.Vector3;
  distancia: number;
  /** Grados desde la vertical: 0 es mirar desde arriba. */
  inclinacion: number;
  /** Grados: 0 es mirar hacia el norte. */
  rumbo: number;
  /** Qué fracción del ancho se corre lo dibujado: positivo a la derecha. */
  corrimiento: number;
  /** Qué fracción del alto se corre lo dibujado: positivo hacia abajo. */
  bajada: number;
}

const suave = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const sale = (t: number) => 1 - (1 - t) ** 3;
const tramo = (desde: number, hasta: number, t: number) => Math.min(Math.max((t - desde) / (hasta - desde), 0), 1);
const mezcla = (a: number, b: number, t: number) => a + (b - a) * t;

function mezclarEncuadres(a: Encuadre, b: Encuadre, t: number, arco: number): Encuadre {
  return {
    objetivo: a.objetivo.clone().lerp(b.objetivo, t),
    distancia: Math.exp(mezcla(Math.log(a.distancia), Math.log(b.distancia), t)) * (1 + arco * Math.sin(Math.PI * t)),
    inclinacion: mezcla(a.inclinacion, b.inclinacion, t),
    rumbo: mezcla(a.rumbo, b.rumbo, t),
    corrimiento: mezcla(a.corrimiento, b.corrimiento, t),
    bajada: mezcla(a.bajada, b.bajada, t),
  };
}

function ubicar(camara: THREE.PerspectiveCamera, encuadre: Encuadre) {
  // Mirar justo desde arriba deja la cámara sin dirección: se inclina un poquito
  const inclinacion = THREE.MathUtils.degToRad(Math.max(encuadre.inclinacion, 0.05));
  const rumbo = THREE.MathUtils.degToRad(encuadre.rumbo);
  camara.position.set(
    encuadre.objetivo.x + encuadre.distancia * Math.sin(inclinacion) * Math.sin(rumbo),
    encuadre.objetivo.y + encuadre.distancia * Math.cos(inclinacion),
    encuadre.objetivo.z + encuadre.distancia * Math.sin(inclinacion) * Math.cos(rumbo),
  );
  camara.lookAt(encuadre.objetivo);
  camara.updateMatrixWorld();
}

/** La distancia a la que un cuadro de `ancho` × `fondo` cabe en la fracción `libre` del ancho. */
function distanciaPara(ancho: number, fondo: number, inclinacion: number, aspecto: number, libre: number, margen: number) {
  const mitad = THREE.MathUtils.degToRad(FOV / 2);
  const alto = fondo * Math.cos(THREE.MathUtils.degToRad(inclinacion)) + 20 * Math.sin(THREE.MathUtils.degToRad(inclinacion));
  return Math.max((alto * margen) / 2 / Math.tan(mitad), (ancho * margen) / 2 / (Math.tan(mitad) * aspecto * libre));
}

/* ---------- Componente ---------- */

interface Pieza {
  grupo: THREE.Group;
  hojas: THREE.Mesh[];
  relieve: Alturas;
  zona: Zona;
  tam: number;
}

interface Clavo {
  alfiler: Alfiler;
  grupo: THREE.Group;
  cabeza: THREE.Mesh;
  /** Dónde queda clavado, ya con la maqueta armada. */
  x: number;
  z: number;
  /** En el país, la altura sobre la mesa; en una pieza, sobre la base de la pieza. */
  y: number;
  alto: number;
  /** De 0 a 1: cuánto se ve su etiqueta. */
  etiqueta: number;
}

interface Escena {
  renderer: THREE.WebGLRenderer;
  camara: THREE.PerspectiveCamera;
  escena: THREE.Scene;
  luz: THREE.DirectionalLight;
  datos: Datos;
  centro: THREE.Vector3;
  hojas: THREE.Mesh[];
  piezas: Map<string, Pieza>;
  clavos: Clavo[];
  calorPais: Manchas;
  calorZona: Map<string, Manchas>;
  liberar: (() => void)[];
}

export default function Maqueta({ emergencias, alfileres, calores, caloresZona, etiqueta, ficha, resaltado, avance, llegada, onEstado }: Props) {
  const raiz = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const nodos = useRef(new Map<string, HTMLDivElement>());
  const fichas = useRef(new Map<string, HTMLDivElement>());
  const escena = useRef<Escena | null>(null);
  // Lo que pide React, leído por el ciclo de dibujo sin volver a armar la maqueta
  const props = useRef({ emergencias, alfileres, calores, caloresZona, resaltado });
  const onEstadoRef = useRef(onEstado);
  const pedir = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = lienzo.current;
    const contenedor = raiz.current;
    if (!canvas || !contenedor) return;
    let vivo = true;
    let cuadro = 0;

    const local = (actual: Escena, lon: number, lat: number): Punto => {
      const [x, y] = pixel(lon, lat, actual.datos.z);
      return [x - actual.datos.origen[0] - actual.centro.x, y - actual.datos.origen[1] - actual.centro.z];
    };

    const cargarCalores = (uniforms: Manchas, lista: Calor[], fuerza: number, actual: Escena) => {
      const cuantos = Math.min(lista.length, MAX_CALORES);
      lista.slice(0, cuantos).forEach((calor, i) => {
        const [x, z] = local(actual, calor.lon, calor.lat);
        uniforms.uCalor.value[i].set(x, z, (calor.radio * 1000) / 2446, calor.fuerza * fuerza);
      });
      uniforms.uCalores.value = cuantos;
    };

    const dibujar = () => {
      cuadro = 0;
      const actual = escena.current;
      if (!actual || !vivo) return;
      const { width, height } = contenedor.getBoundingClientRect();
      if (width < 2 || height < 2) return;
      const { emergencias: orden, calores: calientes, caloresZona: calientesZona, resaltado: resalta } = props.current;
      const m: Momento = momento(avance.get(), orden.length);
      const { camara, datos } = actual;

      // Las hojas del país suben una por una, de la más baja a la más alta. Mientras la hoja de la sección sube, el
      // país se ve plano
      const subida = llegada.get() >= 0.999 ? m.capas : 0;
      let piso = BASE;
      actual.hojas.forEach((malla, i) => {
        const inicio = (i / actual.hojas.length) * 0.78;
        const k = suave(tramo(inicio, inicio + 0.22, subida));
        malla.visible = k > 0.002;
        malla.position.y = piso;
        malla.scale.z = Math.max(k, 0.002) * HOJA;
        piso += k * HOJA;
      });

      // Cada pieza se levanta en su parada; sus hojas crecen mientras sube
      orden.forEach((id, i) => {
        const pieza = actual.piezas.get(id);
        if (!pieza) return;
        const a = alzada(m, i);
        pieza.grupo.visible = a > 0.001;
        if (!pieza.grupo.visible) return;
        pieza.grupo.position.y = mezcla(BASE, ALZA, sale(tramo(0, 0.75, a)));
        let base = BASE_ZONA;
        pieza.hojas.forEach((malla, j) => {
          const inicio = 0.08 + (j / pieza.hojas.length) * 0.5;
          const k = suave(tramo(inicio, inicio + 0.3, a));
          malla.visible = k > 0.002;
          malla.position.y = base;
          malla.scale.z = Math.max(k, 0.002) * HOJA_ZONA;
          base += k * HOJA_ZONA;
        });
        const calor = actual.calorZona.get(id);
        if (calor) cargarCalores(calor, calientesZona[id] ?? [], tramo(0.6, 1, a), actual);
      });

      // Los alfileres del país caen uno por uno; los de una pieza, cuando la pieza ya subió
      const enPais = actual.clavos.filter((clavo) => clavo.alfiler.zona === null);
      const calorPais: Calor[] = [];
      for (const clavo of actual.clavos) {
        let caida: number;
        if (clavo.alfiler.zona === null) {
          const i = enPais.indexOf(clavo);
          caida = caer(m, i);
          clavo.grupo.position.set(clavo.x, clavo.y + (1 - sale(caida)) * 140, clavo.z);
          clavo.etiqueta = tramo(0.85, 1, caida) * m.pais;
          const calor = calientes[clavo.alfiler.id];
          if (calor) calorPais.push({ ...calor, fuerza: calor.fuerza * caida });
          // En una parada los alfileres del país se esconden en la maqueta: quedarían enormes frente a la cámara
          const queda = sale(m.pais);
          clavo.grupo.scale.setScalar(Math.max(queda, 0.001));
          if (queda < 0.01) caida = 0;
        } else {
          const zona = clavo.alfiler.zona;
          const i = orden.indexOf(zona);
          const a = i >= 0 ? alzada(m, i) : 0;
          const j = actual.clavos.filter((otro) => otro.alfiler.zona === zona).indexOf(clavo);
          caida = tramo(0.6 + j * 0.04, 0.78 + j * 0.04, a);
          const pieza = actual.piezas.get(zona);
          clavo.grupo.position.set(clavo.x, (pieza?.grupo.position.y ?? 0) + clavo.y + (1 - sale(caida)) * 26, clavo.z);
          clavo.etiqueta = tramo(0.9, 1, a) * tramo(0.8, 1, caida);
        }
        clavo.grupo.visible = caida > 0.001;
        clavo.cabeza.scale.setScalar(resalta === clavo.alfiler.id ? 1.35 : 1);
      }
      cargarCalores(actual.calorPais, calorPais, 1, actual);
      // Mientras se mira una pieza, el país se apaga hacia el color de la mesa
      actual.calorPais.uVelo.value = (1 - m.pais) * 0.62;

      // La cámara: el país, que se inclina mientras suben las hojas, o la pieza de una emergencia
      const aspecto = width / height;
      const inclinacionPais = mezcla(0, 42, suave(subida));
      const pais: Encuadre = {
        objetivo: new THREE.Vector3(0, 8, 10),
        distancia: distanciaPara(datos.ancho, datos.alto, inclinacionPais, aspecto, 0.72, 1.42),
        inclinacion: inclinacionPais,
        rumbo: mezcla(0, -9, suave(subida)),
        corrimiento: 0.13,
        bajada: 0.035,
      };
      const encuadreDe = (indice: number): Encuadre => {
        const pieza = indice > 0 ? actual.piezas.get(orden[indice - 1]) : undefined;
        if (!pieza) return pais;
        const ancho = pieza.zona.ancho * pieza.tam;
        const fondo = pieza.zona.alto * pieza.tam;
        return {
          objetivo: new THREE.Vector3(pieza.grupo.position.x + ancho / 2, ALZA + 4, pieza.grupo.position.z + fondo / 2),
          distancia: distanciaPara(ancho, fondo, 50, aspecto, 0.5, 1.62),
          inclinacion: 50,
          rumbo: -22,
          corrimiento: -0.17,
          bajada: 0.02,
        };
      };
      const arco = m.desde !== 0 && m.hasta !== 0 ? 1.6 : 0.22;
      const encuadre = mezclarEncuadres(encuadreDe(m.desde), encuadreDe(m.hasta), suave(m.vuelo), arco);
      camara.aspect = aspecto;
      camara.setViewOffset(width, height, -encuadre.corrimiento * width, -encuadre.bajada * height, width, height);
      camara.updateProjectionMatrix();
      ubicar(camara, encuadre);

      // La sombra sigue a lo que se mira: amplia sobre el país, ajustada sobre una pieza
      const sombra = mezcla(95, 470, m.pais);
      const { luz } = actual;
      luz.target.position.copy(encuadre.objetivo).setY(0);
      luz.position.copy(luz.target.position).addScaledVector(LUZ, 900);
      luz.target.updateMatrixWorld();
      const sc = luz.shadow.camera;
      sc.left = -sombra;
      sc.right = sombra;
      sc.top = sombra;
      sc.bottom = -sombra;
      sc.updateProjectionMatrix();

      actual.renderer.render(actual.escena, camara);

      // Las etiquetas y las fichas siguen a su punto en la pantalla
      const punto = new THREE.Vector3();
      for (const clavo of actual.clavos) {
        const nodo = nodos.current.get(clavo.alfiler.id);
        if (!nodo) continue;
        if (clavo.etiqueta <= 0.01 || !clavo.grupo.visible) {
          nodo.style.visibility = "hidden";
          continue;
        }
        punto.set(clavo.grupo.position.x, clavo.grupo.position.y + clavo.alto, clavo.grupo.position.z).project(camara);
        nodo.style.visibility = "visible";
        nodo.style.opacity = clavo.etiqueta.toFixed(3);
        nodo.style.pointerEvents = clavo.etiqueta > 0.9 ? "auto" : "none";
        nodo.style.transform = `translate3d(${(((punto.x + 1) / 2) * width).toFixed(1)}px, ${(((1 - punto.y) / 2) * height).toFixed(1)}px, 0)`;
      }
      orden.forEach((id, i) => {
        const nodo = fichas.current.get(id);
        const pieza = actual.piezas.get(id);
        if (!nodo || !pieza) return;
        const visible = tramo(0.88, 1, alzada(m, i));
        if (visible <= 0.01) {
          nodo.style.visibility = "hidden";
          return;
        }
        // La ficha va a la derecha de la pieza (de su esquina que más sale) y se mueve con ella
        let derecha = -Infinity;
        for (const [cx, cz] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ]) {
          punto
            .set(pieza.grupo.position.x + cx * pieza.zona.ancho * pieza.tam, pieza.grupo.position.y + BASE_ZONA, pieza.grupo.position.z + cz * pieza.zona.alto * pieza.tam)
            .project(camara);
          derecha = Math.max(derecha, ((punto.x + 1) / 2) * width);
        }
        const x = Math.min(derecha + 36, width - nodo.offsetWidth - 32);
        nodo.style.visibility = "visible";
        nodo.style.opacity = visible.toFixed(3);
        nodo.style.pointerEvents = visible > 0.9 ? "auto" : "none";
        nodo.style.transform = `translate3d(${x.toFixed(1)}px, ${((height - nodo.offsetHeight) / 2 + 24 + (1 - visible) * 16).toFixed(1)}px, 0)`;
      });
    };
    pedir.current = () => {
      if (!cuadro) cuadro = requestAnimationFrame(dibujar);
    };

    async function montar() {
      if (!canvas || !contenedor) return;
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setClearColor(0x000000, 0);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      const liberar: (() => void)[] = [() => renderer.dispose()];

      const [datos, crudo] = await Promise.all([fetch(`${RUTA}/colombia.json`).then((r) => r.json() as Promise<Datos>), leerAlturas(`${RUTA}/colombia.png`)]);
      if (!vivo) {
        renderer.dispose();
        return;
      }
      const centro = new THREE.Vector3(datos.ancho / 2, 0, datos.alto / 2);
      const mundo = new THREE.Scene();
      const camara = new THREE.PerspectiveCamera(FOV, 1, 2, 8000);
      liberar.push(() =>
        mundo.traverse((objeto) => {
          if (!(objeto instanceof THREE.Mesh)) return;
          objeto.geometry.dispose();
          (Array.isArray(objeto.material) ? objeto.material : [objeto.material]).forEach((material) => material.dispose());
        }),
      );

      // La mesa: un piso del color de la sección y, encima, la sombra
      const piso = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000), new THREE.MeshBasicMaterial({ color: MESA }));
      piso.rotation.x = -Math.PI / 2;
      piso.position.y = -0.05;
      const sombraMesa = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000), new THREE.ShadowMaterial({ color: "#2b2a24", opacity: 0.2 }));
      sombraMesa.rotation.x = -Math.PI / 2;
      sombraMesa.receiveShadow = true;
      mundo.add(piso, sombraMesa);

      mundo.add(new THREE.HemisphereLight("#ffffff", MESA, 1.4));
      const luz = new THREE.DirectionalLight("#fffaf0", 2.2);
      luz.castShadow = true;
      luz.shadow.mapSize.set(4096, 4096);
      luz.shadow.camera.near = 10;
      luz.shadow.camera.far = 2000;
      luz.shadow.bias = -0.0004;
      luz.shadow.normalBias = 0.4;
      luz.shadow.radius = 3;
      mundo.add(luz, luz.target);

      const textura = trazos(datos);
      liberar.push(() => textura.dispose());
      const comunes: Comunes = {
        uTrazos: { value: textura },
        uOrigen: { value: new THREE.Vector2(-centro.x, -centro.z) },
        uTam: { value: new THREE.Vector2(datos.ancho, datos.alto) },
        uRio: { value: new THREE.Color("#a6d2d3") },
        uTintaClara: { value: new THREE.Color("#eef5f3") },
        uTintaOscura: { value: new THREE.Color("#0a3833") },
        uCalorColor: { value: new THREE.Color("#d8553f") },
        uVeloColor: { value: new THREE.Color(MESA) },
      };
      const calorPais = manchas();

      // El país: la hoja de abajo es el contorno; encima, una hoja por corte, solo adentro del país
      const pais = new THREE.Group();
      pais.position.set(-centro.x, 0, -centro.z);
      mundo.add(pais);
      const color0 = tinte(0);
      const base = hoja([[datos.contorno]], [papel(color0, comunes, calorPais), canto(color0, comunes, calorPais)]);
      base.scale.z = BASE;
      pais.add(base);

      const mascara = document.createElement("canvas");
      mascara.width = datos.ancho;
      mascara.height = datos.alto;
      const pincel = mascara.getContext("2d", { willReadFrequently: true });
      if (!pincel) throw new Error("Sin canvas 2D");
      pincel.beginPath();
      datos.contorno.forEach(([x, y], i) => (i ? pincel.lineTo(x, y) : pincel.moveTo(x, y)));
      pincel.fill();
      const adentro = pincel.getImageData(0, 0, datos.ancho, datos.alto).data;
      // Lo de afuera se hunde antes de suavizar, para que la costa de cada hoja salga curva y no en escalera
      for (let i = 0; i < crudo.alturas.length; i++) {
        const dentro = adentro[i * 4 + 3] / 255;
        crudo.alturas[i] = crudo.alturas[i] * dentro - 300 * (1 - dentro);
      }
      const suaves = suavizar(crudo, 2);

      const hojas = cortar(suaves, CORTES_PAIS, 0.3, 2.5).map(({ metros, poligonos }) => {
        const color = tinte(metros);
        const malla = hoja(poligonos, [papel(color, comunes, calorPais), canto(color, comunes, calorPais)]);
        pais.add(malla);
        return malla;
      });

      const actual: Escena = { renderer, camara, escena: mundo, luz, datos, centro, hojas, piezas: new Map(), clavos: [], calorPais, calorZona: new Map(), liberar };
      escena.current = actual;

      const clavar = (lista: Alfiler[]) => {
        for (const item of lista) {
          const [x, z] = local(actual, item.lon, item.lat);
          if (item.zona === null) {
            const metros = alturaEn(suaves, x + centro.x - 0.5, z + centro.z - 0.5);
            const { grupo, cabeza, alto } = alfiler(3.2, item.falta);
            mundo.add(grupo);
            actual.clavos.push({ alfiler: item, grupo, cabeza, x, z, y: BASE + hojasBajo(metros, CORTES_PAIS) * HOJA, alto, etiqueta: 0 });
            continue;
          }
          const pieza = actual.piezas.get(item.zona);
          if (!pieza) continue;
          const metros = alturaEn(pieza.relieve, (x - pieza.grupo.position.x) / pieza.tam - 0.5, (z - pieza.grupo.position.z) / pieza.tam - 0.5);
          const { grupo, cabeza, alto } = alfiler(0.36, item.falta);
          mundo.add(grupo);
          actual.clavos.push({ alfiler: item, grupo, cabeza, x, z, y: BASE_ZONA + hojasBajo(metros, CORTES_ZONA) * HOJA_ZONA, alto, etiqueta: 0 });
        }
      };
      clavar(props.current.alfileres.filter((item) => item.zona === null));
      onEstadoRef.current("listo");
      pedir.current();

      // Las piezas de cada zona se arman después, para no demorar el país
      for (const [id, zona] of Object.entries(datos.zonas)) {
        const crudoZona = await leerAlturas(`${RUTA}/${zona.archivo}`).catch(() => null);
        if (!vivo || !crudoZona) continue;
        const tam = 1 / 2 ** (zona.z - datos.z);
        const relieve = suavizar(crudoZona, 5);
        const grupo = new THREE.Group();
        grupo.position.set(zona.origen[0] - centro.x, BASE, zona.origen[1] - centro.z);
        grupo.scale.set(tam, 1, tam);
        grupo.visible = false;
        const calor = manchas();
        const cuadro: Punto[][][] = [
          [
            [
              [0, 0],
              [zona.ancho, 0],
              [zona.ancho, zona.alto],
              [0, zona.alto],
            ],
          ],
        ];
        const piezaBase = hoja(cuadro, [papel(color0, comunes, calor), canto(color0, comunes, calor)]);
        piezaBase.scale.z = BASE_ZONA;
        grupo.add(piezaBase);
        const piezaHojas = cortar(relieve, CORTES_ZONA, 0.9, 60).map(({ metros, poligonos }) => {
          const color = tinte(metros);
          const malla = hoja(poligonos, [papel(color, comunes, calor), canto(color, comunes, calor)]);
          grupo.add(malla);
          return malla;
        });
        mundo.add(grupo);
        actual.piezas.set(id, { grupo, hojas: piezaHojas, relieve, zona, tam });
        actual.calorZona.set(id, calor);
        clavar(props.current.alfileres.filter((item) => item.zona === id));
        pedir.current();
      }
    }

    const ajustar = () => {
      const actual = escena.current;
      if (!actual) return;
      const { width, height } = contenedor.getBoundingClientRect();
      actual.renderer.setSize(width, height, false);
      pedir.current();
    };
    const observador = new ResizeObserver(ajustar);
    observador.observe(contenedor);

    onEstadoRef.current("cargando");
    montar()
      .then(ajustar)
      .catch(() => vivo && onEstadoRef.current("error"));
    const dejarAvance = avance.on("change", () => pedir.current());
    const dejarLlegada = llegada.on("change", () => pedir.current());

    return () => {
      vivo = false;
      cancelAnimationFrame(cuadro);
      observador.disconnect();
      dejarAvance();
      dejarLlegada();
      escena.current?.liberar.forEach((liberar) => liberar());
      escena.current = null;
    };
  }, [avance, llegada]);

  useEffect(() => {
    props.current = { emergencias, alfileres, calores, caloresZona, resaltado };
    onEstadoRef.current = onEstado;
    pedir.current();
  }, [emergencias, alfileres, calores, caloresZona, resaltado, onEstado]);

  return (
    <div ref={raiz} className="absolute inset-0 overflow-hidden">
      <canvas ref={lienzo} className="absolute inset-0 size-full" aria-hidden />
      {alfileres.map((item) => (
        <div
          key={item.id}
          ref={(nodo) => {
            if (nodo) nodos.current.set(item.id, nodo);
            else nodos.current.delete(item.id);
          }}
          className="absolute top-0 left-0 will-change-transform"
          style={{ visibility: "hidden" }}
        >
          {etiqueta(item)}
        </div>
      ))}
      {emergencias.map((id) => (
        <div
          key={id}
          ref={(nodo) => {
            if (nodo) fichas.current.set(id, nodo);
            else fichas.current.delete(id);
          }}
          className="absolute top-0 left-0 will-change-transform"
          style={{ visibility: "hidden" }}
        >
          {ficha(id)}
        </div>
      ))}
    </div>
  );
}
