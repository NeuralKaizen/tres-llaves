"use client";

import { Droplets, EyeOff, HeartPulse, MapPin, ShoppingBasket, SprayCan, Tent, type LucideIcon } from "lucide-react";
import { useState } from "react";

import { KeyDots } from "@/components/keys";
import { money, phaseOf, rubroName, type Phase, type RubroId } from "@/lib/llaves";
import { MUNICIPALITIES, providerName, rowsOf, spendOf, statusOf, type MunicipalityId } from "@/lib/recibidos";
import { keysOf, useDemo } from "@/lib/store";
import { card, chip, dot, eyebrow, pill, sectionTitle } from "@/lib/ui";

const RUBRO_ICONS: Record<RubroId, LucideIcon> = {
  agua: Droplets,
  albergue: Tent,
  salud: HeartPulse,
  alimentacion: ShoppingBasket,
  aseo: SprayCan,
};

const PHASES: { id: Phase; label: string; tone: "ok" | "warn" | "alert" }[] = [
  { id: "pagada", label: "Pagadas", tone: "ok" },
  { id: "espera", label: "Esperan una llave", tone: "warn" },
  { id: "persona", label: "Las revisa una persona", tone: "alert" },
];

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** Lo asignado y lo girado de un municipio, por rubro, y cada entrega con sus tres llaves. */
export function WhereMoneyWent() {
  const demo = useDemo();
  const [selected, setSelected] = useState<MunicipalityId>("tado");
  const municipality = MUNICIPALITIES.find((item) => item.id === selected) ?? MUNICIPALITIES[0];
  const spend = spendOf(municipality, (row) => keysOf(row.delivery, demo));
  const rows = rowsOf(municipality);
  const share = pct(spend.paid, spend.assigned);
  const phases = rows.map((row) => phaseOf(keysOf(row.delivery, demo)));

  return (
    <section id="donde-fue" aria-labelledby="donde-fue-titulo" className="scroll-mt-28 pt-20 sm:pt-24">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-12">
        <div>
          <p className={eyebrow}>A dónde fue la plata</p>
          <h2 id="donde-fue-titulo" className={`${sectionTitle} mt-3`}>
            Lo que se gastó en tu municipio
          </h2>
          <p className="mt-3 max-w-[60ch] text-[16.5px] leading-relaxed text-niebla">
            Lo asignado a cada rubro, lo que ya se giró y cada entrega con sus tres llaves. Se gira solo lo que pasó las tres.
          </p>
        </div>
        <p className="flex items-center gap-2 text-[13.5px] text-niebla">
          <EyeOff className="size-4 shrink-0 text-bosque-700" aria-hidden />
          Aquí no aparece ningún nombre ni número de cédula.
        </p>
      </div>

      <div className={`${card} mt-8 p-4 sm:p-5`}>
        <p id="municipio-label" className="px-1 text-[14px] font-medium text-tinta">
          Municipio
        </p>
        <div role="group" aria-labelledby="municipio-label" className="mt-2.5 flex flex-wrap gap-2">
          {MUNICIPALITIES.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={item.id === selected}
              onClick={() => setSelected(item.id)}
              className={pill(item.id === selected)}
            >
              <MapPin className={`size-4 ${item.id === selected ? "text-maiz-400" : "text-niebla"}`} aria-hidden />
              {item.name}
            </button>
          ))}
        </div>
      </div>

      <div key={municipality.id} className="animate-aparece mt-4 grid gap-4 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
        {/* La frase grande: cuánto se asignó y cuánto ya se giró */}
        <div className={`${card} flex flex-col p-6 sm:p-8`}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-medium text-niebla">{municipality.name}, Chocó</span>
            <span className={chip("example")}>Ejemplo</span>
          </div>
          <p className="mt-4 font-display text-[clamp(1.75rem,3.2vw,2.6rem)] leading-[1.08] font-semibold tracking-[-0.03em] text-niebla">
            De los <span className="num text-tinta">{money(spend.assigned)}</span> asignados a {municipality.name}, ya se giraron{" "}
            <span className="num text-bosque-700">{money(spend.paid)}</span>.
          </p>
          <div className="mt-auto pt-10">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-display text-[2.75rem] leading-none font-semibold tracking-[-0.04em] text-tinta">
                <span className="num">{share}</span>
                <span className="text-[1.4rem]"> %</span>
              </span>
              <span className="num text-right text-[13.5px] text-niebla">{money(spend.assigned - spend.paid)} por girar</span>
            </div>
            <div
              role="img"
              aria-label={`${share} % girado`}
              className="mt-3 h-2.5 overflow-hidden rounded-full bg-bosque-50"
            >
              <div className="h-full rounded-full bg-bosque-700 transition-[width] duration-700 ease-salida" style={{ width: `${share}%` }} />
            </div>
            <p className="mt-3 text-[13.5px] text-niebla">de lo asignado ya se giró</p>
          </div>
          <div className="mt-7 border-t border-linea pt-5">
            <p className="text-[13px] font-medium text-tinta">
              <span className="num">{rows.length}</span> {rows.length === 1 ? "entrega publicada" : "entregas publicadas"}
            </p>
            <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-2 text-[13.5px] text-niebla">
              {PHASES.map((phase) => (
                <li key={phase.id} className="flex items-center gap-2">
                  <span className={dot(phase.tone)} aria-hidden />
                  {phase.label}
                  <span className="num font-semibold text-tinta">{phases.filter((item) => item === phase.id).length}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Rubros: girado sobre asignado */}
        <div className={`${card} p-6 sm:p-8`}>
          <h3 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-tinta">Por rubro</h3>
          <ul className="mt-5 space-y-5">
            {spend.rubros.map((item) => {
              const Icon = RUBRO_ICONS[item.rubro];
              const value = pct(item.paid, item.assigned);
              return (
                <li key={item.rubro}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2.5 text-[15px] font-medium text-tinta">
                      <Icon className="size-[18px] text-bosque-700" strokeWidth={1.9} aria-hidden />
                      {rubroName(item.rubro)}
                    </span>
                    <span className="num text-[14px] font-semibold text-tinta">{value} %</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-bosque-50">
                    <div
                      className="h-full rounded-full bg-maiz-400 transition-[width] duration-700 ease-salida"
                      style={{ width: `${value}%` }}
                    />
                  </div>
                  <p className="num mt-1.5 text-[13px] text-niebla">
                    {money(item.paid)} girados de {money(item.assigned)}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Entregas del municipio */}
      <div className={`${card} mt-4 overflow-hidden`}>
        <div className="flex flex-wrap items-end justify-between gap-3 px-6 pt-6 pb-4 sm:px-8 sm:pt-7">
          <div>
            <h3 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-tinta">Entregas en {municipality.name}</h3>
            <p className="mt-1 text-[14px] text-niebla">Cada entrega se paga cuando giran sus tres llaves: cupo, datos y recibido.</p>
          </div>
          <span className={chip("example")}>Ejemplo</span>
        </div>
        <ul className="divide-y divide-linea border-t border-linea">
          {rows.map((row) => {
            const keys = keysOf(row.delivery, demo);
            const status = statusOf(row, keys);
            return (
              <li
                key={row.delivery.id}
                className="grid gap-x-6 gap-y-3 px-6 py-5 sm:px-8 md:grid-cols-[minmax(0,1fr)_auto_7rem] md:items-center"
              >
                <div className="min-w-0">
                  <p className="text-[15.5px] font-semibold text-tinta">
                    {row.assignment.title}
                    <span className="font-normal text-niebla"> · entrega {row.delivery.n}</span>
                  </p>
                  <p className="mt-0.5 text-[13.5px] text-niebla">
                    <span className="num">{row.delivery.qty.toLocaleString("es-CO")}</span> {row.assignment.unit} · {providerName(row)}
                  </p>
                  <p className={`${chip(status.tone)} mt-2.5`}>
                    <span className={dot(status.tone)} aria-hidden />
                    {status.text}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-4 md:contents">
                  <KeyDots keys={keys} />
                  <p className="num font-display text-[19px] font-semibold tracking-[-0.02em] text-tinta md:text-right">
                    {money(row.delivery.amount)}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
