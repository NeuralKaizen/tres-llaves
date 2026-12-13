"use client";

import { Map as MapLibre, Marker, setWorkerUrl, type StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { MotionValue } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/*
 * El terreno del terremoto: foto satelital sin nubes (Sentinel-2 cloudless de EOX) sobre el relieve real (Terrain
 * Tiles de AWS), los dos libres y sin clave. MapLibre necesita WebGL, así que este archivo solo se carga en el
 * navegador. El mapa no se arrastra: la cámara la mueve quien lo usa con `camara`, cuadro a cuadro.
 */

export interface Camara {
  center: [number, number];
  zoom: number;
  pitch: number;
  bearing: number;
}

export interface Punto {
  id: string;
  coords: [number, number];
}

export type EstadoMapa = "cargando" | "listo" | "error";

// MapLibre 6 arranca su worker desde un archivo aparte; el bundler no lo encuentra solo, así que va copiado en public/
setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

const ESTILO: StyleSpecification = {
  version: 8,
  sources: {
    satelite: {
      type: "raster",
      tiles: ["https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg"],
      tileSize: 256,
      maxzoom: 14,
    },
    relieve: {
      type: "raster-dem",
      tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
      encoding: "terrarium",
      tileSize: 256,
      maxzoom: 12,
    },
    sombra: {
      type: "raster-dem",
      tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
      encoding: "terrarium",
      tileSize: 256,
      maxzoom: 12,
    },
  },
  layers: [
    { id: "fondo", type: "background", paint: { "background-color": "#0f1513" } },
    { id: "satelite", type: "raster", source: "satelite", paint: { "raster-saturation": -0.2, "raster-contrast": 0.04, "raster-brightness-max": 0.84 } },
    {
      id: "sombra",
      type: "hillshade",
      source: "sombra",
      // Sombras suaves y casi sin luces: con luces fuertes las crestas parecen nevadas
      paint: { "hillshade-exaggeration": 0.3, "hillshade-shadow-color": "rgba(15, 21, 19, 0.7)", "hillshade-highlight-color": "rgba(238, 245, 243, 0.12)" },
    },
  ],
  terrain: { source: "relieve", exaggeration: 1.5 },
  sky: {
    "sky-color": "#0f1513",
    "horizon-color": "#36463f",
    "fog-color": "#1d2925",
    "sky-horizon-blend": 0.5,
    "horizon-fog-blend": 0.6,
    "fog-ground-blend": 0.4,
  },
};

/**
 * El mapa a pantalla completa de su contenedor. `camara` dice dónde mirar; `izquierda` es el ancho que tapa el panel,
 * para encuadrar en lo que sí se ve. Cada punto lleva encima lo que devuelva `marca`.
 */
export default function MapaTerreno({
  camara,
  puntos,
  marca,
  izquierda = 0,
  onEstado,
}: {
  camara: MotionValue<Camara>;
  puntos: Punto[];
  marca: (id: string) => ReactNode;
  izquierda?: number;
  onEstado?: (estado: EstadoMapa) => void;
}) {
  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapLibre | null>(null);
  const [nodos, setNodos] = useState<{ id: string; node: HTMLDivElement }[]>([]);
  const [listo, setListo] = useState(false);
  const ultimo = useRef({ camara, puntos, izquierda, onEstado });

  useEffect(() => {
    ultimo.current = { camara, puntos, izquierda, onEstado };
  });

  useEffect(() => {
    const node = contenedor.current;
    if (!node) return;
    let cerrado = false;
    let cargado = false;
    const fallar = () => !cerrado && ultimo.current.onEstado?.("error");
    let map: MapLibre;
    try {
      map = new MapLibre({
        container: node,
        style: ESTILO,
        ...ultimo.current.camara.get(),
        interactive: false,
        maxPitch: 76,
        // Los créditos de la imagen y el relieve van escritos en la sección
        attributionControl: false,
        fadeDuration: 0,
      });
    } catch {
      const frame = requestAnimationFrame(fallar);
      return () => cancelAnimationFrame(frame);
    }
    mapa.current = map;
    const espera = window.setTimeout(() => !cargado && fallar(), 20_000);

    map.on("load", () => {
      if (cerrado) return;
      cargado = true;
      window.clearTimeout(espera);
      setNodos(
        ultimo.current.puntos.map((punto) => {
          const element = document.createElement("div");
          new Marker({ element, anchor: "bottom" }).setLngLat(punto.coords).addTo(map);
          return { id: punto.id, node: element };
        }),
      );
      setListo(true);
      ultimo.current.onEstado?.("listo");
    });
    map.on("error", (event) => {
      // Un mosaico que no llega no daña el mapa; solo se avisa si nunca alcanzó a cargar
      if (cargado || "sourceId" in event || "tile" in event) return;
      window.clearTimeout(espera);
      fallar();
    });
    map.getCanvas().addEventListener("webglcontextlost", fallar);

    return () => {
      cerrado = true;
      window.clearTimeout(espera);
      map.remove();
      mapa.current = null;
    };
  }, []);

  // La cámara sigue a `camara` cada vez que cambia
  useEffect(() => {
    const map = mapa.current;
    if (!map || !listo) return;
    const aplicar = () => map.jumpTo({ ...camara.get(), padding: { left: ultimo.current.izquierda, top: 72, right: 0, bottom: 0 } });
    aplicar();
    return camara.on("change", aplicar);
  }, [listo, camara, izquierda]);

  return (
    <>
      {/* MapLibre le pone position: relative a su contenedor; por eso el que ocupa todo es el de afuera */}
      <div className="absolute inset-0">
        <div ref={contenedor} className="size-full" />
      </div>
      {nodos.map((item) => createPortal(marca(item.id), item.node, item.id))}
    </>
  );
}
