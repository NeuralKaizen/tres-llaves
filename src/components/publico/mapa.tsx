"use client";

import "leaflet/dist/leaflet.css";

import type { CircleMarker, LayerGroup, Map as LeafletMap, TileLayer } from "leaflet";
import { HardHat, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Cifra } from "@/components/base/cifra";
import { PageIntro } from "@/components/base/seccion";
import { RUBRO_ICONS } from "@/components/rubro-icon";
import type { EmergenciaId } from "@/lib/datos";
import { COORDENADAS } from "@/lib/datos/coordenadas";
import { useVista } from "@/lib/flujos";
import { FichaObra } from "@/components/obra/seguimiento";
import { money, number, percent, RUBRO_IDS, rubroName, type RubroId } from "@/lib/llaves";
import { obrasDe } from "@/lib/obras/datos";
import { useObra } from "@/lib/obras/flujo";
import { button, container, field, pill, rows } from "@/lib/ui";
import type { Pago } from "@/lib/vista";

import { porMunicipio } from "./derivar";
import { Barra, Capitulo, HASTA_EL_PIE, Leyenda } from "./partes";

type Leaflet = typeof import("leaflet");

const GIRADO = "bg-bosque-700";
const SIN_GIRAR = "bg-tinta/30";

const BASES = [
  { id: "mapa", label: "Mapa" },
  { id: "relieve", label: "Relieve" },
  { id: "satelite", label: "Satélite" },
] as const;

type BaseId = (typeof BASES)[number]["id"];

const OSM = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

/** El radio máximo de un círculo, en píxeles: el del municipio con más plata asignada. */
const RADIO = 46;

interface Punto {
  id: string;
  name: string;
  department: string;
  families: number;
  lat: number;
  lng: number;
  asignado: number;
  girado: number;
  pagos: number;
  /** De 0 a 1: cuánto de lo que pidió ya tiene quien lo compre. */
  coverage: number;
}

const suma = (pagos: Pago[]) => pagos.reduce((sum, pago) => sum + pago.entrega.amount, 0);

/** Lo asignado y lo girado, agrupado por lo que diga `clave`. De mayor a menor. */
function agrupar(pagos: Pago[], clave: (pago: Pago) => string) {
  const grupos = new Map<string, { name: string; asignado: number; girado: number }>();
  for (const pago of pagos) {
    const name = clave(pago);
    const grupo = grupos.get(name) ?? { name, asignado: 0, girado: 0 };
    grupo.asignado += pago.entrega.amount;
    if (pago.phase === "pagada") grupo.girado += pago.entrega.amount;
    grupos.set(name, grupo);
  }
  return [...grupos.values()].sort((a, b) => b.asignado - a.asignado);
}

/** Una columna del recorrido: cada fila con su barra de girado y asignado sin girar. */
function Columna({ title, grupos, max }: { title: string; grupos: ReturnType<typeof agrupar>; max: number }) {
  return (
    <div className="min-w-0">
      <h3 className="text-[14px] font-medium text-white/65">{title}</h3>
      <ul className="mt-4 divide-y divide-white/12 border-y border-white/12">
        {grupos.map((grupo) => (
          <li key={grupo.name} className="py-4">
            <div className="flex items-baseline justify-between gap-4">
              <span className="min-w-0 truncate text-[15.5px] font-semibold text-white">{grupo.name}</span>
              <span className="num shrink-0 font-display text-[18px] font-semibold text-white">{money(grupo.asignado)}</span>
            </div>
            <div className="mt-2.5">
              <Barra
                grow
                className="h-2 rounded-full"
                track="bg-white/8"
                gap="border-noche"
                total={max}
                label={`${grupo.name}: ${money(grupo.asignado)} asignados, ${money(grupo.girado)} girados`}
                segments={[
                  { id: "girado", value: grupo.girado, className: "bg-bosque-600", label: "Girado" },
                  { id: "sin-girar", value: grupo.asignado - grupo.girado, className: "bg-white/45", label: "Asignado, sin girar" },
                ]}
              />
            </div>
            <p className="mt-2 text-[13.5px] text-white/55">{percent(grupo.girado, grupo.asignado)} % girado</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * El mapa de una emergencia: un círculo por municipio. El área del círculo es lo asignado y el núcleo, lo que ya
 * se giró con sus tres llaves. Abajo, el recorrido de la plata: de quién salió, en qué rubro y a qué municipio.
 */
export function MapaPublico({ id }: { id: EmergenciaId }) {
  const view = useVista(id);
  const { emergencia } = view;
  const [rubro, setRubro] = useState<RubroId | null>(null);
  const [actor, setActor] = useState<string | null>(null);
  const [base, setBase] = useState<BaseId>("mapa");
  const [sel, setSel] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  // La obra de reconstrucción de la emergencia: un marcador propio que abre su ficha.
  const obra = useObra(obrasDe(id)[0]?.id);
  const [ficha, setFicha] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const leaflet = useRef<{ L: Leaflet; map: LeafletMap; capa: LayerGroup; bases: Record<BaseId, TileLayer> } | null>(null);

  const vigentes = useMemo(() => view.pagos.filter((pago) => !pago.rejected), [view.pagos]);
  const presentes = RUBRO_IDS.filter((item) => vigentes.some((pago) => pago.asignacion.rubro === item));
  const compradores = useMemo(() => [...new Set(vigentes.map((pago) => pago.buyer))].sort((a, b) => a.localeCompare(b, "es")), [vigentes]);
  const filtrados = useMemo(
    () => vigentes.filter((pago) => (!rubro || pago.asignacion.rubro === rubro) && (!actor || pago.buyer === actor)),
    [vigentes, rubro, actor],
  );

  const puntos = useMemo<Punto[]>(() => {
    const cobertura = new Map(porMunicipio(view).map((item) => [item.municipio.id, item.coverage]));
    return emergencia.municipios.flatMap((municipio) => {
      const coordenada = COORDENADAS[municipio.id];
      if (!coordenada) return [];
      const pagos = filtrados.filter((pago) => pago.asignacion.municipio === municipio.id);
      return [
        {
          id: municipio.id,
          name: municipio.name,
          department: municipio.department,
          families: municipio.families,
          lat: coordenada.lat,
          lng: coordenada.lng,
          asignado: suma(pagos),
          girado: suma(pagos.filter((pago) => pago.phase === "pagada")),
          pagos: pagos.length,
          coverage: cobertura.get(municipio.id) ?? 0,
        },
      ];
    });
  }, [view, emergencia.municipios, filtrados]);

  const total = puntos.reduce((sum, punto) => sum + punto.asignado, 0);
  const girado = puntos.reduce((sum, punto) => sum + punto.girado, 0);
  const con = puntos.filter((punto) => punto.asignado > 0).length;
  const orden = [...puntos].sort((a, b) => b.asignado - a.asignado);

  // El mapa se arma una vez, en el navegador: Leaflet necesita `window`.
  useEffect(() => {
    let cancelado = false;
    let map: LeafletMap | undefined;
    void import("leaflet").then((mod) => {
      const L = ((mod as Leaflet & { default?: Leaflet }).default ?? mod) as Leaflet;
      if (cancelado || !caja.current) return;
      map = L.map(caja.current, { scrollWheelZoom: false, zoomSnap: 0.25 });
      map.attributionControl.setPrefix(false);
      leaflet.current = {
        L,
        map,
        capa: L.layerGroup().addTo(map),
        bases: {
          mapa: L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: OSM }),
          relieve: L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
            subdomains: "abc",
            maxZoom: 17,
            attribution: `Mapa &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA), datos ${OSM}`,
          }),
          satelite: L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
            maxZoom: 18,
            attribution: "Imágenes &copy; Esri, Maxar, Earthstar Geographics",
          }),
        },
      };
      setListo(true);
    });
    return () => {
      cancelado = true;
      map?.remove();
      leaflet.current = null;
      setListo(false);
    };
  }, []);

  // El mapa base elegido.
  useEffect(() => {
    const actual = leaflet.current;
    if (!listo || !actual) return;
    for (const item of BASES) {
      if (item.id === base) actual.bases[item.id].addTo(actual.map);
      else actual.bases[item.id].remove();
    }
  }, [listo, base]);

  // Encuadra los municipios de la emergencia.
  const esquinas = useMemo(
    () => emergencia.municipios.flatMap((municipio) => (COORDENADAS[municipio.id] ? [[COORDENADAS[municipio.id].lat, COORDENADAS[municipio.id].lng] as [number, number]] : [])),
    [emergencia.municipios],
  );
  useEffect(() => {
    const actual = leaflet.current;
    if (!listo || !actual || esquinas.length === 0) return;
    actual.map.fitBounds(esquinas, { padding: [70, 70], maxZoom: 10 });
  }, [listo, esquinas]);

  // Los círculos: se vuelven a dibujar cuando cambia un filtro, lo elegido o los datos de la demo.
  useEffect(() => {
    const actual = leaflet.current;
    if (!listo || !actual) return;
    const { L, capa } = actual;
    const estilo = getComputedStyle(document.documentElement);
    const tinta = estilo.getPropertyValue("--color-tinta").trim() || "#17211f";
    const bosque = estilo.getPropertyValue("--color-bosque-700").trim() || "#145c54";
    const max = Math.max(1, ...puntos.map((punto) => punto.asignado));
    capa.clearLayers();
    for (const punto of [...puntos].sort((a, b) => b.asignado - a.asignado)) {
      const elegido = punto.id === sel;
      const radio = punto.asignado > 0 ? Math.max(9, Math.sqrt(punto.asignado / max) * RADIO) : 7;
      const circulos: CircleMarker[] = [
        L.circleMarker([punto.lat, punto.lng], {
          radius: radio,
          color: tinta,
          weight: elegido ? 3 : 1.5,
          dashArray: punto.asignado > 0 ? undefined : "3 4",
          fillColor: tinta,
          fillOpacity: punto.asignado > 0 ? 0.2 : 0,
        }),
      ];
      if (punto.girado > 0) {
        circulos.push(L.circleMarker([punto.lat, punto.lng], { radius: Math.max(4, Math.sqrt(punto.girado / max) * RADIO), stroke: false, fillColor: bosque, fillOpacity: 0.92 }));
      }
      const etiqueta = document.createElement("span");
      etiqueta.textContent = punto.name;
      circulos[0].bindTooltip(etiqueta, { permanent: true, direction: "top", offset: [0, -radio], opacity: 0.95 });
      for (const circulo of circulos) circulo.on("click", () => setSel(punto.id)).addTo(capa);
    }
    if (obra) {
      // Un marcador con forma de etiqueta, distinto de los círculos de la plata: dice que es una obra y cuánto va.
      const marca = document.createElement("button");
      marca.type = "button";
      marca.className = "obra-marca";
      marca.setAttribute("aria-label", `Abrir la ficha de la obra: ${obra.obra.title}`);
      const nombre = document.createElement("span");
      nombre.textContent = "Obra";
      const avance = document.createElement("strong");
      avance.textContent = `${Math.round(obra.comprobado)} %`;
      marca.append(nombre, avance);
      // Va debajo del círculo del municipio, con la punta hacia arriba: encima queda el nombre del municipio.
      const icono = L.divIcon({ html: marca, className: "obra-icono", iconSize: [110, 34], iconAnchor: [55, -24] });
      L.marker([obra.obra.lugar.lat, obra.obra.lugar.lng], { icon: icono, zIndexOffset: 1000, keyboard: false })
        .on("click", () => setFicha(true))
        .addTo(capa);
    }
  }, [listo, puntos, sel, obra]);

  useEffect(() => {
    if (!ficha) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFicha(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ficha]);

  const elegir = (punto: Punto) => {
    setSel(punto.id);
    leaflet.current?.map.flyTo([punto.lat, punto.lng], Math.max(leaflet.current.map.getZoom(), 10), { duration: 0.6 });
  };

  const recorrido = {
    fuente: agrupar(filtrados, (pago) => pago.buyer),
    rubro: agrupar(filtrados, (pago) => rubroName(pago.asignacion.rubro)),
    municipio: agrupar(filtrados, (pago) => pago.municipio?.name ?? "Sin municipio"),
  };
  const maxRecorrido = Math.max(1, ...Object.values(recorrido).flatMap((grupos) => grupos.map((grupo) => grupo.asignado)));

  return (
    <div className={HASTA_EL_PIE}>
      <div className={container}>
        <PageIntro
          title="Dónde está la emergencia y a dónde llegó la plata"
          lead={`Cada círculo es un municipio de ${emergencia.name}. Su área es lo asignado; el núcleo, lo que ya se giró con sus tres llaves. Filtra por rubro o por quién compra.${obra ? " La etiqueta negra es una obra de reconstrucción: tócala para ver cómo va." : ""}`}
          aside={<Cifra label={`Asignado en ${number(con)} de ${number(puntos.length)} municipios`} value={total} note={`${percent(girado, total)} % ya se giró`} />}
        />

        <div className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <div role="group" aria-label="Filtrar por rubro" className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={!rubro} className={pill(!rubro)} onClick={() => setRubro(null)}>
              Todos los rubros
            </button>
            {presentes.map((item) => {
              const Icon = RUBRO_ICONS[item];
              return (
                <button key={item} type="button" aria-pressed={rubro === item} className={pill(rubro === item)} onClick={() => setRubro(item)}>
                  <Icon className="size-4" strokeWidth={1.9} aria-hidden />
                  {rubroName(item)}
                </button>
              );
            })}
          </div>
          <div className="w-full max-w-[19rem]">
            <label htmlFor="mapa-actor" className="sr-only">
              Quién compra
            </label>
            <select id="mapa-actor" className={field} value={actor ?? ""} onChange={(event) => setActor(event.target.value || null)}>
              <option value="">Todos los que compran</option>
              {compradores.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-10 pb-20 lg:grid-cols-[minmax(0,1fr)_23rem] lg:pb-28">
          <div>
            <div className="relative isolate overflow-hidden rounded-[24px] ring-1 ring-linea">
              <div ref={caja} role="region" aria-label={`Mapa de los municipios de ${emergencia.name}`} className="h-[30rem] w-full bg-piedra lg:h-[36rem]" />
              <div role="group" aria-label="Mapa base" className="absolute top-4 right-4 z-[1000] flex gap-1 rounded-full bg-white p-1 shadow-[0_8px_24px_-12px_rgba(23,33,31,0.45)]">
                {BASES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={base === item.id}
                    onClick={() => setBase(item.id)}
                    className={`h-9 rounded-full px-3.5 text-[13.5px] font-medium transition-colors ${base === item.id ? "bg-tinta text-white" : "text-tinta hover:bg-piedra"}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-5">
              <Leyenda
                items={[
                  { label: "Asignado", className: "bg-tinta/20 ring-1 ring-tinta" },
                  { label: "Girado", className: GIRADO },
                  { label: "Sin nada asignado", className: "border border-dashed border-tinta" },
                ]}
              />
            </div>
            {obra ? (
              <button type="button" onClick={() => setFicha(true)} className="mt-6 grid w-full gap-x-6 gap-y-3 rounded-[24px] bg-white px-6 py-5 text-left ring-1 ring-linea transition-shadow hover:ring-humo sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
                <span className="grid size-11 place-items-center rounded-full bg-tinta text-white">
                  <HardHat className="size-5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13.5px] font-medium text-niebla">Obra de reconstrucción en {obra.obra.municipio}</span>
                  <span className="mt-0.5 block text-[17px] font-semibold text-tinta">{obra.obra.title}</span>
                  <span className="mt-1 block text-[14px] text-niebla">
                    {Math.round(obra.comprobado)} % de avance medido, {money(obra.giradoValor)} invertidos de {money(obra.obra.valor)}
                  </span>
                </span>
                <span className={button({ variant: "secondary", size: "sm" })}>Ver cómo va</span>
              </button>
            ) : null}
          </div>

          <div>
            <h2 className="text-[14px] font-medium text-niebla">Por municipio. Toca uno para ubicarlo en el mapa</h2>
            <ul className={`mt-4 ${rows}`}>
              {orden.map((punto) => (
                <li key={punto.id}>
                  <button
                    type="button"
                    aria-pressed={sel === punto.id}
                    onClick={() => elegir(punto)}
                    className={`block w-full px-3 py-4 text-left transition-colors ${sel === punto.id ? "bg-white" : "hover:bg-white/60"}`}
                  >
                    <span className="flex items-baseline justify-between gap-4">
                      <span className="min-w-0 truncate text-[16px] font-semibold text-tinta">{punto.name}</span>
                      <span className="num shrink-0 font-display text-[19px] font-semibold tracking-[-0.02em] text-tinta">{money(punto.asignado)}</span>
                    </span>
                    <span className="mt-2 block">
                      <Barra
                        className="h-2 rounded-full"
                        total={Math.max(1, ...puntos.map((item) => item.asignado))}
                        label={`${punto.name}: ${money(punto.asignado)} asignados, ${money(punto.girado)} girados`}
                        segments={[
                          { id: "girado", value: punto.girado, className: GIRADO, label: "Girado" },
                          { id: "sin-girar", value: punto.asignado - punto.girado, className: SIN_GIRAR, label: "Asignado, sin girar" },
                        ]}
                      />
                    </span>
                    <span className="mt-2 block text-[13.5px] text-niebla">
                      {number(punto.families)} familias, {punto.pagos === 1 ? "1 pago" : `${number(punto.pagos)} pagos`}, {Math.round(punto.coverage * 100)} % de lo pedido cubierto
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {obra && ficha ? (
        <div role="dialog" aria-modal="true" aria-labelledby="ficha-obra-titulo" className="fixed inset-0 z-[1500] flex items-end justify-center bg-noche/60 sm:items-center sm:p-6" onClick={() => setFicha(false)}>
          <div className="max-h-[92dvh] w-full max-w-[64rem] overflow-y-auto rounded-t-[28px] bg-white px-6 py-7 shadow-[0_40px_120px_-40px_rgba(0,0,0,0.6)] sm:rounded-[28px] sm:px-10 sm:py-9" onClick={(event) => event.stopPropagation()}>
            <div className="mb-8 flex items-start justify-between gap-6">
              <div className="min-w-0">
                <p className="text-[14px] font-medium text-niebla">
                  Obra de reconstrucción en {obra.obra.municipio}. {obra.obra.direccion}
                </p>
                <h2 id="ficha-obra-titulo" className="mt-1 font-display text-[clamp(1.6rem,2.6vw,2.2rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-tinta">
                  {obra.obra.title}
                </h2>
                <p className="mt-2 text-[14.5px] leading-snug text-niebla">
                  Construye {obra.obra.contratistaName}. Paga {obra.obra.contratante}. Mide y confirma la interventoría.
                </p>
              </div>
              <button type="button" onClick={() => setFicha(false)} className={button({ variant: "secondary", size: "sm" })} autoFocus>
                <X className="size-4" aria-hidden />
                Cerrar
              </button>
            </div>
            <FichaObra vista={obra} />
          </div>
        </div>
      ) : null}

      <Capitulo
        id="recorrido"
        tone="noche"
        title="El recorrido de la plata"
        lead="Lo asignado y aprobado: de quién salió, en qué rubro se gastó y a qué municipio llegó. Sigue los mismos filtros del mapa."
        action={
          <Leyenda
            dark
            items={[
              { label: "Girado", className: "bg-bosque-600" },
              { label: "Asignado, sin girar", className: "bg-white/45" },
            ]}
          />
        }
      >
        {filtrados.length ? (
          <div className="grid gap-x-12 gap-y-12 lg:grid-cols-3">
            <Columna title="De quién salió" grupos={recorrido.fuente} max={maxRecorrido} />
            <Columna title="En qué rubro" grupos={recorrido.rubro} max={maxRecorrido} />
            <Columna title="A qué municipio" grupos={recorrido.municipio} max={maxRecorrido} />
          </div>
        ) : (
          <p className="max-w-[36rem] border-t border-white/12 pt-8 text-[17px] leading-relaxed text-white/70">Con estos filtros no hay nada asignado todavía.</p>
        )}
      </Capitulo>
    </div>
  );
}
