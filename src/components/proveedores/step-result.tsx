"use client";

import { Check } from "lucide-react";

import { money } from "@/lib/llaves";
import { dayOf, longDate, STATUS, TIERS, type Outcome } from "@/lib/proveedores";
import { chip, darkCard, dot } from "@/lib/ui";

import { StepHeading } from "./parts";

export function StepResult({ outcome, saved, focus }: { outcome: Outcome; saved: boolean; focus: boolean }) {
  const { provider, rule } = outcome;
  const status = STATUS[provider.status];
  const short = provider.name.replace(/ S\.A\.S\.$/, "");
  const rejected = provider.status === "rechazado";

  const title =
    provider.status === "validado"
      ? `${short} quedó validada`
      : provider.status === "revision"
        ? `${short} queda en revisión`
        : `${short} no puede recibir dinero`;

  const lede =
    provider.status === "validado"
      ? "Pasó todas las revisiones. Desde ya se le pueden hacer asignaciones hasta su monto máximo."
      : provider.status === "revision"
        ? "Lo decide una persona. Mientras tanto nadie le puede asignar dinero; si lo aprueba, queda con el tope de empresa nueva."
        : "La revisión encontró un antecedente que le impide contratar con el Estado. Queda registrado para que nadie le asigne dinero.";

  return (
    <div>
      <StepHeading step={4} focus={focus} title={title}>
        {lede}
      </StepHeading>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <span className={chip(status.tone)}>
          <span className={dot(status.tone)} aria-hidden />
          {status.long}
        </span>
        <span className="text-[13.5px] text-niebla">
          Inscrita el {longDate(provider.registered)}, día {dayOf(provider.registered)} de la emergencia
        </span>
      </div>

      <div
        className={`mt-7 grid gap-4 rounded-[22px] p-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-8 sm:p-7 ${
          rejected ? "bg-alerta-50 ring-1 ring-alerta/20 ring-inset" : darkCard
        }`}
      >
        <div>
          <p className={`text-[14px] ${rejected ? "text-alerta/80" : "text-white/70"}`}>Monto máximo</p>
          <p
            className={`num mt-1.5 font-display text-[2.8rem] leading-none font-semibold tracking-[-0.04em] ${rejected ? "text-alerta" : "text-maiz-400"}`}
          >
            {rejected ? "Sin monto" : money(provider.cap)}
          </p>
        </div>
        <div className={`sm:border-l sm:pl-8 ${rejected ? "sm:border-alerta/20" : "sm:border-white/15"}`}>
          <p className={`text-[15px] leading-relaxed ${rejected ? "text-tinta" : "text-white/90"}`}>{rule}.</p>
          {!rejected ? (
            <p className="mt-2 text-[13px] leading-relaxed text-white/55">Es lo máximo que puede sumar en asignaciones, entre todos los actores.</p>
          ) : null}
        </div>
      </div>

      <div className="mt-4 rounded-[22px] p-5 ring-1 ring-linea ring-inset sm:p-6">
        <p className="text-[14px] font-semibold text-tinta">El tope depende de cuándo se inscribe</p>
        <ol className="mt-3 space-y-1">
          {TIERS.map((tier) => {
            const applies = !rejected && tier.cap === provider.cap;
            return (
              <li
                key={tier.cap}
                className={`grid items-center gap-x-3 gap-y-2 rounded-xl px-3 py-2.5 text-[14px] [grid-template-areas:'icon_label_amount'_'._bar_bar'] [grid-template-columns:1rem_minmax(0,1fr)_auto] sm:[grid-template-areas:'icon_label_bar_amount'] sm:[grid-template-columns:1rem_15rem_minmax(0,1fr)_4.75rem] ${
                  applies ? "bg-bosque-50" : ""
                }`}
              >
                <span className="[grid-area:icon]">
                  {applies ? <Check className="size-4 text-bosque-700" strokeWidth={2.6} aria-hidden /> : null}
                </span>
                <span className={`[grid-area:label] leading-snug ${applies ? "font-medium text-bosque-800" : rejected ? "text-niebla/70" : "text-niebla"}`}>
                  {tier.short.charAt(0).toUpperCase() + tier.short.slice(1)}
                  {tier.note ? <span className="block text-[12.5px] font-normal text-niebla">{tier.note}</span> : null}
                  {applies ? <span className="sr-only"> (le aplica)</span> : null}
                </span>
                <span aria-hidden className="h-2 overflow-hidden rounded-full bg-papel ring-1 ring-linea ring-inset [grid-area:bar]">
                  <span
                    className={`block h-full rounded-full ${
                      rejected ? "bg-linea" : applies ? (tier.cap === 100 ? "bg-maiz-400" : "bg-bosque-700") : "bg-bosque-200"
                    }`}
                    style={{ width: `${(tier.cap / TIERS[0].cap) * 100}%` }}
                  />
                </span>
                <span className={`num text-right font-semibold [grid-area:amount] ${applies ? "text-bosque-800" : "text-tinta/70"}`}>
                  {money(tier.cap)}
                </span>
              </li>
            );
          })}
        </ol>
        {rejected ? <p className="mt-3 px-3 text-[13px] text-alerta">Con un antecedente así no aplica ningún tope.</p> : null}
      </div>

      {saved ? (
        <p className="mt-6 flex animate-aparece items-start gap-2.5 rounded-2xl bg-bosque-50 px-4 py-3.5 text-[14.5px] leading-snug text-bosque-800" role="status">
          <Check className="mt-px size-[18px] shrink-0" strokeWidth={2.6} aria-hidden />
          {provider.status === "validado"
            ? "Quedó en la lista de proveedores inscritos. Ya se le pueden hacer asignaciones hasta su monto máximo."
            : provider.status === "revision"
              ? "Quedó en la lista como en revisión. Nadie le puede asignar dinero hasta que una persona lo apruebe."
              : "Quedó registrado como rechazado, para que nadie le asigne dinero."}
        </p>
      ) : null}
    </div>
  );
}
