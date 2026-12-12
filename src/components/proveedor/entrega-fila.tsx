import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { KeyDots, PhaseChip } from "@/components/base/llaves";
import { money, number } from "@/lib/llaves";
import type { Estado } from "@/lib/proveedor/panel";
import type { Pago } from "@/lib/vista";

/** Lo que falta, en una frase: "Frenada" en rojo si una regla la frenó; lo demás en tinta. */
export function EstadoTexto({ estado, className = "" }: { estado: Estado; className?: string }) {
  const frenada = estado.phase === "frenada" && !estado.rejected;
  const [head, ...rest] = estado.text.split(": ");
  return (
    <span className={`block ${className}`}>
      <span className={`block text-[15.5px] leading-snug ${estado.phase === "pagada" ? "text-niebla" : "text-tinta"} ${estado.tuyo ? "font-semibold" : ""}`}>
        {frenada && rest.length ? (
          <>
            <span className="font-semibold text-alerta">{head}:</span> {rest.join(": ")}
          </>
        ) : (
          estado.text
        )}
      </span>
      {estado.next ? <span className="mt-1 block text-[13.5px] leading-snug text-niebla">{estado.next}</span> : null}
    </span>
  );
}

/**
 * Una entrega del proveedor en una lista: qué es, qué le falta para girarse, cuánto y sus tres llaves. Si lo que
 * falta es la factura, la fila lleva a subirla; si no, al pago en la página pública.
 */
export function EntregaFila({ pago, estado }: { pago: Pago; estado: Estado }) {
  const href = estado.tuyo ? `/proveedor/entregas?pago=${pago.entrega.folio}` : `/emergencias/${pago.emergencia}/pagos/${pago.entrega.folio}`;
  return (
    <li>
      <Link
        href={href}
        className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 py-6 transition-colors hover:bg-white/70 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1.6fr)_7.5rem_4.5rem_7rem] md:px-3"
      >
        <span className="min-w-0">
          <span className="block text-[16px] font-semibold text-tinta">
            {pago.asignacion.title}
            <span className="font-normal text-niebla">, entrega {pago.entrega.n}</span>
          </span>
          <span className="mt-0.5 block text-[14px] text-niebla">
            {number(pago.entrega.qty)} {pago.asignacion.unit}. <span className="num">{pago.entrega.folio}</span>
          </span>
        </span>
        <span className="num text-right font-display text-[20px] font-semibold tracking-[-0.02em] text-tinta md:order-3">{money(pago.entrega.amount)}</span>
        <EstadoTexto estado={estado} className="col-span-2 md:order-2 md:col-span-1" />
        <span className="hidden justify-center md:order-4 md:flex">
          <KeyDots keys={pago.keys} />
        </span>
        <span className="hidden items-center justify-end gap-2 md:order-5 md:flex">
          <PhaseChip phase={pago.phase} rejected={pago.rejected} />
          <ArrowUpRight className="size-4 text-humo transition-colors group-hover:text-tinta" aria-hidden />
        </span>
      </Link>
    </li>
  );
}

/** La cabecera de columnas de una lista de entregas. */
export function EntregaFilaHead() {
  return (
    <div className="hidden grid-cols-[minmax(0,1.15fr)_minmax(0,1.6fr)_7.5rem_4.5rem_7rem] gap-x-6 px-3 pb-3 text-[13px] font-medium text-niebla md:grid">
      <span>Entrega</span>
      <span>Lo que falta para que te paguen</span>
      <span className="text-right">Monto</span>
      <span className="text-center">Llaves</span>
      <span className="text-right">Estado</span>
    </div>
  );
}
