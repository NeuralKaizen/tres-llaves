"use client";

import { ChevronDown, CircleAlert, Droplets, HeartPulse, Package, ShoppingBasket, SprayCan, Tent } from "lucide-react";
import { useState } from "react";

import { CheckList } from "@/components/keys";
import { money, PROVIDERS, type Provider, type ProviderStatus } from "@/lib/llaves";
import { dayOf, digitsOf, reasonOf, shortDate, STATUS } from "@/lib/proveedores";
import { useDemo } from "@/lib/store";
import { card, chip, dot, eyebrow, iconTile, pill, sectionTitle } from "@/lib/ui";

export type Filter = "todos" | ProviderStatus;

const FILTERS: { id: Filter; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "validado", label: "Validados" },
  { id: "revision", label: "En revisión" },
  { id: "rechazado", label: "Rechazados" },
];

export const anchorOf = (nit: string) => `proveedor-${digitsOf(nit)}`;

const ICONS = { agua: Droplets, albergue: Tent, salud: HeartPulse, alimentacion: ShoppingBasket, aseo: SprayCan, otro: Package };

/** El ícono sale de lo que vende, porque el proveedor no guarda su rubro. */
function iconOf(sells: string): keyof typeof ICONS {
  const text = sells.toLowerCase();
  if (/agua|bidón|bidon/.test(text)) return "agua";
  if (/carpa|toldo|colchon|cobija|albergue/.test(text)) return "albergue";
  if (/medic|botiqu|salud|droguer/.test(text)) return "salud";
  if (/mercado|aliment|víver|viver|comida/.test(text)) return "alimentacion";
  if (/aseo|higiene|jabón|jabon/.test(text)) return "aseo";
  return "otro";
}

export function ProviderList({ filter, onFilter, highlight }: { filter: Filter; onFilter: (filter: Filter) => void; highlight: string | null }) {
  const demo = useDemo();
  const exampleNits = new Set(PROVIDERS.map((provider) => digitsOf(provider.nit)));
  const fresh = demo.providers.filter((provider) => !exampleNits.has(digitsOf(provider.nit)));
  const all = [...fresh.map((provider) => ({ provider, example: false })), ...PROVIDERS.map((provider) => ({ provider, example: true }))];
  const count = (id: Filter) => (id === "todos" ? all.length : all.filter((item) => item.provider.status === id).length);
  const visible = filter === "todos" ? all : all.filter((item) => item.provider.status === filter);

  return (
    <section aria-labelledby="inscritos" className="mt-20 md:mt-24">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div>
          <p className={eyebrow}>Quién puede recibir dinero</p>
          <h2 id="inscritos" className={`${sectionTitle} mt-2`}>
            Proveedores inscritos
          </h2>
          <p className="mt-2 text-[15px] text-niebla">
            {fresh.length
              ? `${all.length} proveedores: ${PROVIDERS.length} de ejemplo y ${fresh.length} ${fresh.length === 1 ? "inscrito" : "inscritos"} en esta demo`
              : `${all.length} proveedores de ejemplo. Los que inscribas aparecen aquí.`}
          </p>
        </div>
        <div role="group" aria-label="Filtrar por estado" className="flex flex-wrap gap-2">
          {FILTERS.map((item) => {
            const active = filter === item.id;
            return (
              <button key={item.id} type="button" aria-pressed={active} onClick={() => onFilter(item.id)} className={pill(active)}>
                {item.label}
                <span className={`num text-[13px] ${active ? "text-white/70" : "text-niebla"}`}>{count(item.id)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {visible.length ? (
        <ul className="mt-7 grid items-start gap-4 md:grid-cols-2">
          {visible.map(({ provider, example }) => (
            <li key={provider.nit}>
              <ProviderCard provider={provider} example={example} highlight={highlight === provider.nit} />
            </li>
          ))}
        </ul>
      ) : (
        <p className={`${card} mt-7 p-8 text-center text-[15px] text-niebla`}>No hay proveedores con este estado.</p>
      )}
    </section>
  );
}

function ProviderCard({ provider, example, highlight }: { provider: Provider; example: boolean; highlight: boolean }) {
  const [open, setOpen] = useState(false);
  const status = STATUS[provider.status];
  const Icon = ICONS[iconOf(provider.sells)];
  const reason = provider.status === "validado" ? null : reasonOf(provider);
  const panel = `${anchorOf(provider.nit)}-revisiones`;

  return (
    <article
      id={anchorOf(provider.nit)}
      tabIndex={-1}
      className={`scroll-mt-28 p-5 outline-none sm:p-6 ${card} transition-shadow duration-500 ${highlight ? "ring-2 ring-maiz-400" : ""}`}
    >
      <div className="flex items-start gap-4">
        <span className={iconTile}>
          <Icon className="size-5" strokeWidth={2} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={chip(status.tone)}>
              <span className={dot(status.tone)} aria-hidden />
              {status.label}
            </span>
            {example ? <span className={chip("example")}>Ejemplo</span> : <span className={chip("neutral")}>Inscrito en esta demo</span>}
          </div>
          <h3 className="mt-2.5 font-display text-[20px] leading-tight font-semibold tracking-[-0.02em] text-tinta">{provider.name}</h3>
          <p className="mt-1 text-[14.5px] text-niebla">{provider.sells}</p>
        </div>
      </div>

      {reason ? (
        <p
          className={`mt-4 flex items-start gap-2 rounded-2xl px-3.5 py-2.5 text-[14px] leading-snug ${
            provider.status === "rechazado" ? "bg-alerta-50 text-alerta" : "bg-maiz-50 text-maiz-800"
          }`}
        >
          <CircleAlert className="mt-px size-4 shrink-0" aria-hidden />
          {reason}
        </p>
      ) : null}

      <dl className="mt-5 grid grid-cols-[1fr_1fr_auto] gap-3 border-t border-linea pt-4">
        <div>
          <dt className="text-[12.5px] text-niebla">NIT</dt>
          <dd className="num mt-0.5 text-[14.5px] font-medium text-tinta">{provider.nit}</dd>
        </div>
        <div>
          <dt className="text-[12.5px] text-niebla">Inscripción</dt>
          <dd className="mt-0.5 text-[14.5px] font-medium text-tinta">
            {shortDate(provider.registered)}
            <span className="block text-[12.5px] font-normal text-niebla">día {dayOf(provider.registered)}</span>
          </dd>
        </div>
        <div className="text-right">
          <dt className="text-[12.5px] text-niebla">Monto máximo</dt>
          <dd className="num mt-0.5 font-display text-[22px] leading-tight font-semibold tracking-[-0.02em] text-tinta">
            {provider.status === "rechazado" ? <span className="text-[16px] text-alerta">Sin monto</span> : money(provider.cap)}
            {provider.status === "revision" ? (
              <span className="block font-sans text-[12px] font-normal tracking-normal text-niebla">si lo aprueban</span>
            ) : null}
          </dd>
        </div>
      </dl>

      <div className="mt-4 border-t border-linea pt-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panel}
          onClick={() => setOpen((current) => !current)}
          className="group -mx-2 inline-flex items-center gap-1.5 rounded-full px-2 py-2 text-[14px] font-semibold text-bosque-700 transition-colors hover:bg-bosque-50"
        >
          {open ? "Ocultar" : "Ver"} las {provider.checks.length} revisiones
          <ChevronDown className={`size-4 transition-transform duration-300 ${open ? "rotate-180" : ""}`} aria-hidden />
        </button>
        <div
          id={panel}
          inert={!open}
          className={`grid transition-[grid-template-rows] duration-500 ease-salida ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
        >
          <div className="overflow-hidden">
            <div className="pt-2 pb-1">
              <CheckList checks={provider.checks} />
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
