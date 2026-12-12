import { ArrowRight, Clock, MapPin, Package, ShieldCheck, Store } from "lucide-react";
import Link from "next/link";

import { PriceBar } from "@/components/facturas/price-bar";
import { RECENT_ALERTS, deliveryLabel, type RecentAlert } from "@/lib/facturas";
import { findProvider, findRow, money, when } from "@/lib/llaves";
import { button, card, chip, dot, eyebrow, sectionTitle } from "@/lib/ui";

/** Lo que frenó la revisión de facturas en los últimos días. */
export function RecentAlerts() {
  return (
    <section aria-labelledby="alertas" className="mt-24">
      <div className="grid gap-5 pb-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-12">
        <div>
          <p className={eyebrow}>Alertas</p>
          <h2 id="alertas" className={`${sectionTitle} mt-3`}>
            Alertas recientes
          </h2>
          <p className="mt-3 max-w-[60ch] text-[16px] leading-relaxed text-niebla">
            Lo que la revisión de facturas frenó esta semana. Ningún caso se paga solo: lo decide una persona en Asignaciones y
            la decisión queda en la bitácora.
          </p>
        </div>
        <p className="flex items-center gap-2.5 text-[14px] text-niebla lg:pb-1">
          <span className={chip("example")}>Alertas de ejemplo</span>
          <span>
            <span className="font-semibold text-tinta">3 alertas</span> en 3 días
          </span>
        </p>
      </div>

      <ul className="space-y-5">
        {RECENT_ALERTS.map((alert) => (
          <li key={alert.id}>
            <AlertCard alert={alert} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function AlertCard({ alert }: { alert: RecentAlert }) {
  const row = findRow(alert.delivery);
  const provider = row ? findProvider(row.assignment.provider) : undefined;

  return (
    <article className={`${card} p-6 sm:p-7`}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)_190px] lg:gap-10">
        <div>
          <span className={chip("alert")}>
            <span className={dot("alert")} />
            {alert.chip}
          </span>
          <h3 className="mt-3 font-display text-[21px] leading-[1.15] font-semibold tracking-[-0.02em] text-tinta">
            {alert.headline}
          </h3>
          {row ? (
            <ul className="mt-3 space-y-1.5 text-[14px] text-niebla">
              <li className="flex items-center gap-2">
                <Package className="size-4 shrink-0" aria-hidden />
                <span className="font-medium text-tinta">{deliveryLabel(row)}</span>
              </li>
              <li className="flex items-center gap-2">
                <Store className="size-4 shrink-0" aria-hidden />
                {provider?.name}
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="size-4 shrink-0" aria-hidden />
                {row.assignment.municipality}, Chocó
              </li>
            </ul>
          ) : null}
        </div>

        <div className="lg:border-l lg:border-dashed lg:border-linea lg:pl-10">
          <p className="text-[12px] font-semibold tracking-[0.14em] text-niebla uppercase">Qué se detectó</p>
          {alert.price ? (
            <div className="mt-3">
              <PriceBar price={alert.price} />
            </div>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {alert.facts.map((fact) => (
                <li key={fact.label} className="flex gap-2.5 text-[14px] leading-snug">
                  <span
                    aria-hidden
                    className={`mt-[0.45em] size-2 shrink-0 rounded-full ${fact.tone === "frenada" ? "bg-alerta" : "bg-niebla/40"}`}
                  />
                  <span>
                    <span className="block text-[12.5px] text-niebla">{fact.label}</span>
                    <span className={`block font-medium ${fact.tone === "frenada" ? "text-alerta" : "num text-tinta"}`}>
                      {fact.value}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:text-right">
          <p className="num font-display text-[40px] leading-none font-semibold tracking-[-0.04em] text-tinta">{money(alert.held)}</p>
          <p className="mt-2 text-[13.5px] leading-snug text-niebla">{alert.heldLabel}</p>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-4 border-t border-dashed border-linea pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-niebla">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-4" aria-hidden />
            Detectada: {when(alert.detected)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-4" aria-hidden />
            Fuente: {alert.source}
          </span>
          <span className={chip("example")}>Ejemplo</span>
        </div>
        <Link href="/asignaciones" className={`${button({ size: "sm" })} self-start sm:self-auto`}>
          Decidir en Asignaciones
          <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden />
        </Link>
      </div>
    </article>
  );
}
