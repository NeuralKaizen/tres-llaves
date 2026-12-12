"use client";

import { KeyRound } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import { dateLong, pesos, shortCufe, type InvoiceDoc } from "@/lib/facturas";
import { dot } from "@/lib/ui";

export type ReceiptStatus = "idle" | "checking" | "clean" | "alerts";

interface ReceiptProps {
  doc: InvoiceDoc | null;
  origin: string | null;
  status: ReceiptStatus;
  alerts: number;
}

/** La factura como la leyó la plataforma: sale de la ranura cada vez que llega una nueva. */
export function InvoiceReceipt({ doc, origin, status, alerts }: ReceiptProps) {
  const paper = useRef<HTMLDivElement>(null);
  const printed = doc?.cufe ?? "vacía";

  useEffect(() => {
    const element = paper.current;
    if (!element || printed === "vacía") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const animation = element.animate([{ transform: "translateY(-102%)" }, { transform: "translateY(0)" }], {
      duration: 950,
      easing: "cubic-bezier(0.16, 1, 0.3, 1)",
    });
    return () => animation.cancel();
  }, [printed]);

  return (
    <div>
      <div aria-hidden className="relative z-10 h-3.5 rounded-full bg-bosque-900 p-1">
        <div className="h-full rounded-full bg-bosque-950" />
      </div>
      <div className="-mt-[7px] px-2.5 [clip-path:inset(0_-3rem_-5rem_-3rem)]">
        <div ref={paper} className="drop-shadow-[0_22px_30px_rgba(6,39,36,0.15)]">
          <div className="recibo-borde bg-white px-6 pt-7 pb-10">
            <div className="flex items-start justify-between gap-3">
              <p className="flex items-center gap-2">
                <span className="grid size-7 place-items-center rounded-lg bg-bosque-800">
                  <KeyRound className="size-3.5 text-maiz-400" strokeWidth={2.4} aria-hidden />
                </span>
                <span className="font-display text-[17px] font-semibold tracking-[-0.03em]">Tres Llaves</span>
              </p>
              <span className="pt-1.5 text-[11px] font-semibold tracking-[0.14em] text-niebla uppercase">Factura leída</span>
            </div>
            <p className="mt-1.5 min-h-[18px] text-[12.5px] text-niebla">{origin ?? "Se llena cuando eliges o subes una factura"}</p>

            <div className="mt-5 rounded-2xl bg-bosque-50 px-4 py-3.5">
              <p className="flex items-center justify-between gap-3 text-[12px] text-bosque-700">
                <span className="font-medium">Factura electrónica</span>
                <StatusChip status={status} alerts={alerts} />
              </p>
              <p className="num mt-1 font-display text-[26px] leading-tight font-semibold tracking-[0.01em] text-bosque-900">
                {doc ? doc.number : <span className="text-bosque-700/35">— — —</span>}
              </p>
            </div>

            <Divider />

            <dl className="space-y-0.5">
              <Row label="Emisor" value={doc?.issuer} />
              <Row label="NIT" value={doc?.nit} />
              <Row label="CUFE" value={doc ? <span title={doc.cufe}>{shortCufe(doc.cufe)}</span> : null} />
              <Row label="Fecha" value={doc ? dateLong(doc.date) : null} />
            </dl>

            <Divider />

            <p className="text-[11px] font-semibold tracking-[0.14em] text-niebla uppercase">Ítems</p>
            {doc ? (
              <ul className="mt-2 space-y-2">
                {doc.lines.map((line, index) => (
                  <li key={`${line.description}-${index}`} className="flex items-baseline justify-between gap-4 text-[13.5px]">
                    <span className="min-w-0">
                      <span className="block leading-snug font-medium">{line.description}</span>
                      <span className="num block text-[12.5px] text-niebla">
                        {line.qty.toLocaleString("es-CO")} × {pesos(line.unitPrice)}
                      </span>
                    </span>
                    <span className="num shrink-0 font-medium">{pesos(line.qty * line.unitPrice)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[13.5px] text-niebla/60">Por leer</p>
            )}

            <Divider />

            <p className="flex items-baseline justify-between gap-4">
              <span className="text-[14px] font-semibold">Total</span>
              <span className="num text-right font-display text-[26px] leading-none font-semibold tracking-[-0.03em]">
                {doc ? pesos(doc.total) : <span className="font-sans text-[13.5px] font-normal tracking-normal text-niebla/60">Por leer</span>}
              </span>
            </p>

            <Divider />

            <p className="text-[12px] leading-relaxed text-niebla">
              La consulta del CUFE ante la DIAN es simulada en este prototipo. Proveedores y facturas de ejemplo.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatusChip({ status, alerts }: { status: ReceiptStatus; alerts: number }) {
  const pill = "inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[12px] font-medium";
  if (status === "clean")
    return (
      <span className={`${pill} text-bosque-700`}>
        <span className={dot("ok")} />
        Sin alertas
      </span>
    );
  if (status === "alerts")
    return (
      <span className={`${pill} text-alerta`}>
        <span className={dot("alert")} />
        {alerts === 1 ? "1 alerta" : `${alerts} alertas`}
      </span>
    );
  if (status === "checking")
    return (
      <span className={`${pill} text-maiz-800`}>
        <span className={`${dot("warn")} animate-pulse`} />
        Verificando
      </span>
    );
  return <span className="font-medium text-bosque-700/60">Por verificar</span>;
}

function Divider() {
  return <hr aria-hidden className="my-4 border-0 border-t border-dashed border-linea" />;
}

function Row({ label, value }: { label: string; value: ReactNode | null | undefined }) {
  return (
    <div className="grid grid-cols-[minmax(4.5rem,1fr)_auto] items-baseline gap-3 py-1 text-[13.5px]">
      <dt className="bg-[radial-gradient(circle,var(--color-linea)_1px,transparent_1.4px)] bg-[length:5px_5px] bg-[position:0_78%] bg-repeat-x text-niebla">
        <span className="bg-white pr-2">{label}</span>
      </dt>
      <dd className="max-w-[230px] text-right leading-snug">
        {value ? <span className="num font-medium text-tinta">{value}</span> : <span className="text-niebla/60">Por leer</span>}
      </dd>
    </div>
  );
}
