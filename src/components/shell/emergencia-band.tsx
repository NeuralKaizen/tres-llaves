"use client";

import { usePathname, useRouter } from "next/navigation";

import { Menu, MenuItem } from "@/components/base/menu";
import { SubTabs, Tabs, type TabItem } from "@/components/base/tabs";
import { EMERGENCIAS, HOY, type Emergencia } from "@/lib/datos";
import { obrasDe } from "@/lib/obras/datos";
import { daysBetween } from "@/lib/llaves";
import { container } from "@/lib/ui";

export const dayOf = (emergencia: Emergencia) => daysBetween(emergencia.start, emergencia.end ?? HOY);

/** "Activa, día 124" o "Cerrada, duró 210 días". */
export function statusText(emergencia: Emergencia) {
  return emergencia.status === "activa" ? `Activa, día ${dayOf(emergencia)}` : `Cerrada, duró ${dayOf(emergencia)} días`;
}

/** El punto de una emergencia: late si está activa. */
export function StatusDot({ emergencia, light = false }: { emergencia: Emergencia; light?: boolean }) {
  const active = emergencia.status === "activa";
  return (
    <span className="relative grid size-2.5 shrink-0 place-items-center" aria-hidden>
      {active ? <span className={`absolute inset-0 animate-ping rounded-full ${light ? "bg-white/70" : "bg-tinta/40"}`} /> : null}
      <span className={`relative size-2.5 rounded-full ${active ? (light ? "bg-white" : "bg-tinta") : "bg-humo"}`} />
    </span>
  );
}

/** Elegir emergencia. Mantiene la pestaña en la que está, si la otra emergencia la tiene. */
export function EmergenciaPicker({
  current,
  onPick,
  options = EMERGENCIAS,
  dark = false,
  className = "",
}: {
  current: Emergencia;
  onPick: (emergencia: Emergencia) => void;
  options?: Emergencia[];
  dark?: boolean;
  className?: string;
}) {
  return (
    <Menu
      className={`min-w-0 ${className}`}
      buttonClassName={`h-11 max-w-full min-w-0 rounded-full px-3 transition-colors ${dark ? "text-white hover:bg-white/10" : "text-tinta hover:bg-piedra"}`}
      label={
        <>
          <StatusDot emergencia={current} light={dark} />
          <span className="min-w-0 text-left leading-tight">
            <span className="block truncate text-[15px] font-semibold tracking-[-0.01em]">{current.name}</span>
            <span className={`block truncate text-[12.5px] ${dark ? "text-white/60" : "text-niebla"}`}>
              {statusText(current)}, {current.place}
            </span>
          </span>
        </>
      }
    >
      {(close) =>
        options.map((emergencia) => (
          <MenuItem
            key={emergencia.id}
            active={emergencia.id === current.id}
            onClick={() => {
              close();
              onPick(emergencia);
            }}
          >
            <span className="mt-1.5">
              <StatusDot emergencia={emergencia} />
            </span>
            <span>
              <span className="block text-[15px] font-semibold">{emergencia.name}</span>
              <span className="block text-[13px] text-niebla">
                {statusText(emergencia)}, {emergencia.place}
              </span>
            </span>
          </MenuItem>
        ))
      }
    </Menu>
  );
}

/** La franja de una emergencia en las páginas públicas: cuál es, en qué va y sus secciones. */
export function EmergenciaBand({ id }: { id: string }) {
  const emergencia = EMERGENCIAS.find((item) => item.id === id) ?? EMERGENCIAS[0];
  const router = useRouter();
  const pathname = usePathname();
  const base = `/emergencias/${emergencia.id}`;
  // Siete secciones en vez de diez: lo que va junto comparte pestaña y se elige en una segunda fila.
  const activa = emergencia.status === "activa";
  const conPrueba = emergencia.id === "terremoto-2026"; // La prueba con contratos reales de SECOP: solo el terremoto los tiene cargados.
  const tabs: TabItem[] = [
    { href: base, label: "Resumen", exact: true },
    { href: `${base}/plata`, label: "La plata" },
    { href: `${base}/pagos`, label: "Pagos" },
    {
      href: `${base}/territorio`,
      label: "Territorio",
      sub: [
        { href: `${base}/territorio`, label: "Por municipio" },
        { href: `${base}/mapa`, label: "En el mapa" },
      ],
    },
    activa
      ? {
          href: `${base}/convocatorias`,
          label: "Compras",
          sub: [
            { href: `${base}/convocatorias`, label: "Convocatorias" },
            { href: `${base}/precios`, label: "Precios de referencia" },
          ],
        }
      : { href: `${base}/precios`, label: "Precios" },
    ...(obrasDe(emergencia.id).length > 0 ? [{ href: `${base}/obra`, label: "Obras" }] : []),
    conPrueba
      ? {
          href: `${base}/calificacion`,
          label: "Control",
          sub: [
            { href: `${base}/calificacion`, label: "Calificación" },
            { href: `${base}/prueba`, label: "La prueba con contratos reales" },
          ],
        }
      : { href: `${base}/calificacion`, label: "Calificación" },
  ];
  return (
    <>
      <div className="sticky top-[72px] z-30 border-b border-linea bg-papel/90 backdrop-blur-xl">
        <div className={`${container} flex min-h-[64px] flex-wrap items-center justify-between gap-x-6 gap-y-2 py-2`}>
          <EmergenciaPicker
            current={emergencia}
            onPick={(next) => {
              const rest = pathname.slice(base.length).split("/")[1];
              // Se queda en la misma sección si la otra emergencia la tiene; si no, en la más cercana.
              const keep =
                rest === "convocatorias" && next.status !== "activa"
                  ? "/precios"
                  : rest === "prueba" && next.id !== "terremoto-2026"
                    ? "/calificacion"
                    : rest === "obra" && obrasDe(next.id).length === 0
                      ? ""
                      : rest
                        ? `/${rest}`
                        : "";
              router.push(`/emergencias/${next.id}${keep}`);
            }}
          />
          <Tabs items={tabs} />
        </div>
      </div>
      <div className={container}>
        <SubTabs items={tabs} className="pt-6" />
      </div>
    </>
  );
}
