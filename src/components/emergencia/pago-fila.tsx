import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { KeyDots, PhaseChip } from "@/components/base/llaves";
import { dateTiny, money, number } from "@/lib/llaves";
import type { Pago } from "@/lib/vista";

/** La fecha que mejor cuenta en qué va un pago: cuándo se giró, o la última cosa que pasó. */
export function pagoDate(pago: Pago): string | undefined {
  return pago.entrega.paid ?? pago.entrega.received?.date ?? pago.entrega.invoice?.date ?? pago.asignacion.date;
}

/**
 * Un pago en una lista: qué se compró, para dónde, a quién, cuánto y sus tres llaves. Toda la fila lleva al
 * detalle del pago.
 */
export function PagoFila({ pago, showBuyer = false }: { pago: Pago; showBuyer?: boolean }) {
  const date = pagoDate(pago);
  return (
    <li>
      <Link
        href={`/emergencias/${pago.emergencia}/pagos/${pago.entrega.folio}`}
        className="group grid grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 py-5 transition-colors hover:bg-white/70 lg:grid-cols-[5.5rem_minmax(0,1.6fr)_minmax(0,1fr)_8rem_6.5rem_7rem] lg:px-3"
      >
        <span className="num text-[14px] text-niebla">{date ? dateTiny(date) : ""}</span>
        <span className="min-w-0">
          <span className="block truncate text-[16px] font-semibold text-tinta">
            {pago.asignacion.title}
            <span className="font-normal text-niebla">, entrega {pago.entrega.n}</span>
          </span>
          <span className="block truncate text-[14px] text-niebla">
            {number(pago.entrega.qty)} {pago.asignacion.unit}
            {showBuyer ? `. Compra ${pago.buyer}` : ""}
          </span>
        </span>
        <span className="hidden min-w-0 truncate text-[14.5px] text-niebla lg:block">{pago.provider?.name ?? "Sin proveedor"}</span>
        <span className="num text-right font-display text-[18px] font-semibold tracking-[-0.02em] text-tinta">{money(pago.entrega.amount)}</span>
        <span className="hidden justify-center lg:flex">
          <KeyDots keys={pago.keys} />
        </span>
        <span className="hidden items-center justify-end gap-2 lg:flex">
          <PhaseChip phase={pago.phase} rejected={pago.rejected} />
          <ArrowUpRight className="size-4 text-humo transition-colors group-hover:text-tinta" aria-hidden />
        </span>
      </Link>
    </li>
  );
}

/** La cabecera de columnas de una lista de pagos. */
export function PagoFilaHead() {
  return (
    <div className="hidden grid-cols-[5.5rem_minmax(0,1.6fr)_minmax(0,1fr)_8rem_6.5rem_7rem] gap-x-6 px-3 pb-3 text-[13px] font-medium text-niebla lg:grid">
      <span>Fecha</span>
      <span>Qué se compró</span>
      <span>Proveedor</span>
      <span className="text-right">Monto</span>
      <span className="text-center">Llaves</span>
      <span className="text-right">Estado</span>
    </div>
  );
}
