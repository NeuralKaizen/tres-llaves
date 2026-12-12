import { Check, Clock, LoaderCircle, X } from "lucide-react";

import { PriceBar } from "@/components/facturas/price-bar";
import type { InvoiceCheck } from "@/lib/facturas";
import { chip, dot } from "@/lib/ui";

const pctLabel = (diff: number) => `${diff > 0 ? "+" : diff < 0 ? "−" : ""}${Math.round(Math.abs(diff) * 100)} %`;

/** Las seis revisiones de la factura: se resuelven una por una, en orden. */
export function CheckSteps({ checks, shown }: { checks: InvoiceCheck[]; shown: number }) {
  return (
    <ol className="space-y-1">
      {checks.map((check, index) => {
        const done = index < shown;
        const current = index === shown;
        return (
          <li key={check.id} className="flex gap-3.5">
            <StepIcon state={done ? check.state : current ? "current" : "later"} />
            <div className={`min-w-0 flex-1 pb-4 ${index < checks.length - 1 ? "border-b border-dashed border-linea" : ""} pt-1`}>
              <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                <span
                  className={`text-[15px] font-semibold tracking-[-0.01em] transition-colors duration-300 ${
                    done || current ? "text-tinta" : "text-niebla/55"
                  }`}
                >
                  {check.label}
                </span>
                {done && check.state === "frenada" ? (
                  <span className={`${chip("alert")} animate-aparece`}>
                    <span className={dot("alert")} />
                    {check.alert}
                    {check.price ? ` ${pctLabel(check.price.diff)}` : ""}
                  </span>
                ) : null}
                {done && check.state === "girada" && check.price ? (
                  <span className={`${chip("ok")} animate-aparece`}>
                    <span className={dot("ok")} />
                    {Math.abs(check.price.diff) < 0.005 ? "En la mediana" : `${pctLabel(check.price.diff)} frente a la mediana`}
                  </span>
                ) : null}
              </p>
              {done ? (
                <div className="animate-aparece">
                  <p className={`mt-0.5 text-[14.5px] leading-snug ${check.state === "frenada" ? "text-alerta" : "text-tinta/80"}`}>
                    {check.text}
                  </p>
                  {check.price ? (
                    <div className="mt-3 mb-1">
                      <PriceBar price={check.price} />
                    </div>
                  ) : null}
                  <p className="mt-1 text-[12.5px] text-niebla">{check.source}</p>
                </div>
              ) : current ? (
                <p className="mt-0.5 text-[14px] text-niebla">Revisando…</p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function StepIcon({ state }: { state: InvoiceCheck["state"] | "current" | "later" }) {
  const base = "mt-0.5 grid size-8 shrink-0 place-items-center rounded-full transition-colors duration-300";
  if (state === "girada")
    return (
      <span className={`${base} bg-bosque-800 text-maiz-400`}>
        <Check className="size-4" strokeWidth={2.8} aria-hidden />
        <span className="sr-only">Pasó:</span>
      </span>
    );
  if (state === "frenada")
    return (
      <span className={`${base} bg-alerta text-white`}>
        <X className="size-4" strokeWidth={2.8} aria-hidden />
        <span className="sr-only">Alerta:</span>
      </span>
    );
  if (state === "espera")
    return (
      <span className={`${base} bg-maiz-50 text-maiz-800 ring-1 ring-maiz-400/50 ring-inset`}>
        <Clock className="size-4" strokeWidth={2.4} aria-hidden />
        <span className="sr-only">Pendiente:</span>
      </span>
    );
  if (state === "current")
    return (
      <span className={`${base} bg-white text-bosque-700 ring-1 ring-bosque-200 ring-inset`}>
        <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" strokeWidth={2.4} aria-hidden />
      </span>
    );
  return <span aria-hidden className={`${base} bg-white ring-1 ring-linea ring-inset`} />;
}
