"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { Foto } from "@/components/base/foto";
import { StatusDot, statusText } from "@/components/shell/emergencia-band";
import { EMERGENCIAS } from "@/lib/datos";
import { useDemo } from "@/lib/demo";
import { money, number, percent } from "@/lib/llaves";
import { rows } from "@/lib/ui";
import { vistaOf } from "@/lib/vista";

function Dato({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div>
      <dt className="text-[13.5px] text-niebla">{label}</dt>
      <dd className="num mt-1 font-display text-[26px] font-semibold tracking-[-0.03em] text-tinta">{value}</dd>
      {note ? <dd className="text-[13px] text-niebla">{note}</dd> : null}
    </div>
  );
}

/** Todas las emergencias, primero las activas: cada fila lleva a su resumen. */
export function EmergenciasLista() {
  const demo = useDemo();
  const views = EMERGENCIAS.map((emergencia) => vistaOf(emergencia.id, demo)).sort((a, b) =>
    a.emergencia.status === b.emergencia.status ? b.emergencia.start.localeCompare(a.emergencia.start) : a.emergencia.status === "activa" ? -1 : 1,
  );
  return (
    <ul className={rows}>
      {views.map((view, index) => {
        const { emergencia, totales } = view;
        const closed = emergencia.status === "cerrada";
        const families = emergencia.municipios.reduce((total, municipio) => total + municipio.families, 0);
        return (
          <li key={emergencia.id}>
            <Link href={`/emergencias/${emergencia.id}`} className="group grid gap-8 py-10 lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-12">
              <div className="relative h-60 overflow-hidden rounded-[24px] bg-piedra lg:h-full lg:min-h-[15rem]">
                <Foto id={emergencia.photo} credit="texto" priority={index === 0} sizes="(min-width: 1024px) 22rem, 100vw" imgClassName="transition-transform duration-700 group-hover:scale-[1.03]" />
              </div>
              <div className="flex flex-col">
                <div className="flex items-start justify-between gap-6">
                  <div>
                    <p className="flex items-center gap-2.5 text-[15px] font-medium text-niebla">
                      <StatusDot emergencia={emergencia} />
                      {statusText(emergencia)}, {emergencia.place}
                    </p>
                    <h2 className="mt-3 font-display text-[40px] leading-[1.02] font-semibold tracking-[-0.04em] text-tinta">{emergencia.name}</h2>
                  </div>
                  <ArrowUpRight className="mt-2 size-6 shrink-0 text-humo transition-colors group-hover:text-tinta" aria-hidden />
                </div>
                <p className="mt-4 max-w-[46rem] text-[16px] leading-relaxed text-niebla">{emergencia.summary}</p>
                <dl className="mt-auto grid grid-cols-2 gap-x-8 gap-y-6 pt-8 md:grid-cols-4">
                  <Dato label="Comprometido" value={money(totales.comprometido)} note={`${view.aportes.length} aportes`} />
                  <Dato label="Girado" value={money(totales.girado)} note={`${percent(totales.girado, totales.asignado)} % de lo asignado`} />
                  {closed ? (
                    <Dato label="Calificación" value={`${view.calificacion.nota.toLocaleString("es-CO")} de 5`} note="Punto de partida de la siguiente" />
                  ) : totales.frenado > 0 ? (
                    <Dato label="Frenado antes de salir" value={money(totales.frenado)} note={`${view.pagos.filter((pago) => pago.phase === "frenada").length} pagos esperan una decisión`} />
                  ) : (
                    <Dato label="Espera una llave" value={money(totales.espera)} note="Ningún pago frenado" />
                  )}
                  <Dato label="Familias en el registro" value={number(families)} note={`${emergencia.municipios.length} municipios`} />
                </dl>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
