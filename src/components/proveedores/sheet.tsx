"use client";

import { KeyRound } from "lucide-react";
import type { ReactNode } from "react";

import { money } from "@/lib/llaves";
import { dayOf, formatNit, SELLS, sellsText, shortDate, STATUS, weekdayDate, type Draft, type Outcome } from "@/lib/proveedores";
import { dot } from "@/lib/ui";

import styles from "./sheet.module.css";

export interface SheetProps {
  draft: Draft;
  outcome: Outcome | null;
  /** la cámara de comercio ya se leyó */
  read: boolean;
  /** la validación empezó */
  checking: boolean;
  /** la validación terminó */
  done: boolean;
  saved: boolean;
  today: string | null;
}

/** La ficha del proveedor: un recibo que se llena mientras se avanza y se vuelve a imprimir al guardar. */
export function Sheet(props: SheetProps) {
  return (
    <div>
      <div aria-hidden className="relative z-10 h-3.5 rounded-full bg-bosque-900 p-[4px]">
        <div className="h-full rounded-full bg-bosque-950" />
      </div>
      <div className="-mt-[7px] px-2.5 [clip-path:inset(0_-4rem_-6rem_-4rem)]">
        <div key={props.saved ? "saved" : "draft"} className={styles.print}>
          <Paper {...props} />
        </div>
      </div>
    </div>
  );
}

function Paper({ draft, outcome, read, checking, done, saved, today }: SheetProps) {
  const provider = outcome?.provider;
  const status = provider ? STATUS[provider.status] : null;
  const sells = sellsText(draft);
  const rubro = draft.sells && draft.sells !== "otro" && draft.detail.trim() ? draft.sells : null;

  return (
    <div className="drop-shadow-[0_22px_32px_rgba(6,39,36,0.16)]">
      <div className="recibo-borde bg-white px-6 pt-7 pb-10 text-tinta">
        <div className="flex items-start justify-between gap-3">
          <p className="flex items-center gap-2">
            <span className="grid size-7 place-items-center rounded-lg bg-bosque-800">
              <KeyRound className="size-3.5 text-maiz-400" strokeWidth={2.4} aria-hidden />
            </span>
            <span className="font-display text-[17px] font-semibold tracking-[-0.03em]">Tres Llaves</span>
          </p>
          <span className="pt-1.5 text-[11px] font-semibold tracking-[0.14em] text-niebla uppercase">
            {saved ? "Inscrito" : "Ficha"}
          </span>
        </div>
        <p className="mt-2 min-h-[18px] text-[12.5px] text-niebla">
          {today ? `${weekdayDate(today)} · día ${dayOf(today)}` : null}
        </p>

        <Divider />

        <dl className="space-y-0.5">
          <Row label="NIT" value={draft.nit.trim() ? <span className="num">{formatNit(draft.nit)}</span> : null} />
          <Row label="Razón social" value={draft.name.trim() || null} />
          <Row label="Qué vende" value={sells || null} sub={rubro ? rubroLabel(rubro) : undefined} />
          <Row
            label="Matrícula"
            value={read && outcome ? <span className="num">{outcome.reading.matricula}</span> : null}
            sub={read && provider ? `desde ${shortDate(provider.founded)}` : undefined}
          />
          <Row
            label="Inscripción"
            value={checking && provider ? shortDate(provider.registered) : null}
            sub={checking && provider ? `día ${dayOf(provider.registered)} de la emergencia` : undefined}
          />
          <Row
            label="Estado"
            value={
              done && status ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className={dot(status.tone)} aria-hidden />
                  {status.label}
                </span>
              ) : checking ? (
                <span className="text-niebla">Validando…</span>
              ) : null
            }
          />
        </dl>

        <Divider />

        <div className="flex items-baseline justify-between gap-4">
          <span className="text-[14px] font-semibold">Monto máximo</span>
          <span className="num text-right font-display text-[28px] leading-none font-semibold tracking-[-0.03em]">
            {done && provider ? (
              <span key="value" className="block animate-aparece">
                {provider.status === "rechazado" ? (
                  <span className="text-[20px] text-alerta">Sin monto</span>
                ) : (
                  money(provider.cap)
                )}
                {provider.status === "revision" ? (
                  <span className="mt-1 block font-sans text-[12px] font-normal tracking-normal text-niebla">si una persona lo aprueba</span>
                ) : null}
              </span>
            ) : (
              <span className="font-sans text-[13.5px] font-normal tracking-normal text-niebla/60">Por llenar</span>
            )}
          </span>
        </div>

        <Divider />

        <p className="text-[12px] leading-relaxed text-niebla">
          {saved
            ? "Guardado en este navegador. RUES y DIAN se consultaron de forma simulada: es un prototipo."
            : "Se llena mientras avanzas. RUES y DIAN se consultan de forma simulada en este prototipo."}
        </p>
      </div>
    </div>
  );
}

const rubroLabel = (id: string) => `Rubro: ${SELLS.find((option) => option.id === id)?.label ?? id}`;

function Divider() {
  return <hr aria-hidden className="my-4 border-0 border-t border-dashed border-linea" />;
}

/** Una línea de la ficha: etiqueta, puntos guía y el valor, que entra suave cuando aparece. */
function Row({ label, value, sub }: { label: string; value: ReactNode | null; sub?: string }) {
  return (
    <div className="flex items-baseline gap-2 py-1 text-[13.5px]">
      <dt className="flex min-w-0 flex-1 items-baseline gap-2 text-niebla after:mb-[3px] after:min-w-4 after:flex-1 after:border-b after:border-dotted after:border-linea after:content-['']">
        <span className="shrink-0">{label}</span>
      </dt>
      <dd className="max-w-[64%] text-right">
        {value ? (
          <span key="value" className="block animate-aparece">
            <span className="block leading-snug font-medium break-words text-tinta">{value}</span>
            {sub ? <span className="block text-[12px] text-niebla">{sub}</span> : null}
          </span>
        ) : (
          <span key="empty" className="text-niebla/60">
            Por llenar
          </span>
        )}
      </dd>
    </div>
  );
}
