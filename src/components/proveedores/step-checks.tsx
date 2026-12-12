"use client";

import { Check, CircleAlert, LoaderCircle, Minus, X } from "lucide-react";

import type { Check as CheckItem, ProviderStatus } from "@/lib/llaves";
import { jevOf } from "@/lib/proveedores";

import { StepHeading } from "./parts";

const tile = {
  girada: "bg-bosque-50 text-bosque-700",
  frenada: "bg-alerta-50 text-alerta",
  espera: "bg-papel text-niebla ring-1 ring-linea ring-inset",
};

const icons = { girada: Check, frenada: X, espera: Minus };

/** Las revisiones aparecen una por una; la siguiente muestra de dónde se está consultando. */
export function StepChecks({
  checks,
  shown,
  status,
  focus,
}: {
  checks: CheckItem[];
  shown: number;
  status: ProviderStatus;
  focus: boolean;
}) {
  const done = shown >= checks.length;
  const stopped = checks.filter((check) => check.state === "frenada").length;
  const next = checks[shown];

  return (
    <div>
      <StepHeading step={3} focus={focus} title="Revisamos la empresa antes de que reciba dinero">
        Cada revisión dice de dónde sale. RUES y DIAN están simulados en este prototipo.
      </StepHeading>

      <div className="mt-7 flex items-baseline justify-between gap-4 border-b border-linea pb-3">
        <p className="text-[14px] font-semibold text-tinta" aria-live="polite">
          {done ? `Listo: ${checks.length} revisiones` : `Revisando ${Math.min(shown + 1, checks.length)} de ${checks.length}`}
        </p>
        <p className="num text-[13px] text-niebla">
          {checks.slice(0, shown).filter((check) => check.state === "girada").length} bien
          {stopped && done ? ` · ${stopped} para mirar` : ""}
        </p>
      </div>

      <ol className="divide-y divide-linea">
        {checks.slice(0, shown).map((check) => {
          const Icon = icons[check.state];
          const jev = jevOf(check);
          return (
            <li key={check.text} className="flex animate-aparece gap-4 py-4">
              <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${tile[check.state]}`}>
                <Icon className="size-[18px]" strokeWidth={2.6} aria-hidden />
                <span className="sr-only">{check.state === "girada" ? "Pasó:" : check.state === "frenada" ? "No pasó:" : "Pendiente:"}</span>
              </span>
              <div className="min-w-0 flex-1">
                {jev ? (
                  <>
                    <p className={`text-[15px] leading-snug ${check.state === "frenada" ? "text-alerta" : "text-tinta"}`}>{jev.question}</p>
                    <div className="mt-2 flex items-center gap-3">
                      <span aria-hidden className="h-1.5 w-full max-w-[14rem] overflow-hidden rounded-full bg-papel ring-1 ring-linea ring-inset">
                        <span
                          className={`block h-full rounded-full ${jev.yes >= 50 ? "bg-bosque-600" : "bg-alerta"}`}
                          style={{ width: `${Math.max(jev.yes, 3)}%` }}
                        />
                      </span>
                      <span className={`num shrink-0 text-[13.5px] font-semibold ${jev.yes >= 50 ? "text-bosque-700" : "text-alerta"}`}>
                        {jev.yes} % sí
                      </span>
                    </div>
                  </>
                ) : (
                  <p className={`text-[15px] leading-snug ${check.state === "frenada" ? "text-alerta" : "text-tinta"}`}>{check.text}</p>
                )}
                {check.source ? <p className="mt-1 text-[12.5px] text-niebla">{check.source}</p> : null}
              </div>
            </li>
          );
        })}
        {next ? (
          <li className="flex animate-aparece items-center gap-4 py-4" aria-hidden>
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-papel text-bosque-700 ring-1 ring-linea ring-inset">
              <LoaderCircle className="size-[18px] animate-spin" aria-hidden />
            </span>
            <p className="text-[14.5px] text-niebla">Consultando {next.source ?? "la fuente"}…</p>
          </li>
        ) : null}
      </ol>

      {done ? (
        <p
          className={`mt-2 flex animate-aparece items-start gap-2.5 rounded-2xl px-4 py-3.5 text-[14.5px] leading-snug ${
            status === "validado" ? "bg-bosque-50 text-bosque-800" : status === "revision" ? "bg-maiz-50 text-maiz-800" : "bg-alerta-50 text-alerta"
          }`}
        >
          {status === "validado" ? (
            <Check className="mt-px size-[18px] shrink-0" strokeWidth={2.6} aria-hidden />
          ) : (
            <CircleAlert className="mt-px size-[18px] shrink-0" aria-hidden />
          )}
          {status === "validado"
            ? "Pasó todas las revisiones."
            : status === "revision"
              ? `${stopped} ${stopped === 1 ? "revisión no pasó" : "revisiones no pasaron"}. Una persona decide si se puede inscribir.`
              : "La revisión se detuvo aquí: con este antecedente no puede contratar con el Estado."}
        </p>
      ) : null}
    </div>
  );
}
