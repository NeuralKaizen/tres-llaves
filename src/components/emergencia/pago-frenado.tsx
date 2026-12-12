import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { KeyRow } from "@/components/base/llaves";
import { KEYS, money } from "@/lib/llaves";
import { card } from "@/lib/ui";
import type { Pago } from "@/lib/vista";

/** Qué frenó un pago, en una frase: la primera revisión que no pasó. */
export function reasonOf(pago: Pago): { key: string; text: string; source?: string } | null {
  for (const key of KEYS) {
    const check = pago.keys[key.id].checks.find((item) => item.state === "frenada");
    if (check) return { key: key.name, text: check.text, source: check.source };
  }
  return null;
}

/** Un pago que una regla frenó: cuánto, qué es, por qué se frenó y sus tres llaves. */
export function PagoFrenado({ pago }: { pago: Pago }) {
  const reason = reasonOf(pago);
  return (
    <Link
      href={`/emergencias/${pago.emergencia}/pagos/${pago.entrega.folio}`}
      className={`${card} group flex h-full flex-col p-7 transition-transform duration-300 hover:-translate-y-1`}
    >
      <div className="flex items-start justify-between gap-4">
        <span className="num text-[13px] font-medium text-niebla">{pago.entrega.folio}</span>
        <ArrowUpRight className="size-5 text-humo transition-colors group-hover:text-tinta" aria-hidden />
      </div>
      <p className="mt-5 num font-display text-[34px] leading-none font-semibold tracking-[-0.035em] text-tinta">{money(pago.entrega.amount)}</p>
      <p className="mt-2 text-[15px] text-niebla">
        {pago.asignacion.title}, entrega {pago.entrega.n}
      </p>
      {reason ? (
        <div className="mt-6 flex-1 border-l-2 border-alerta pl-4">
          <p className="text-[13px] font-semibold text-alerta">Frenó la llave de {reason.key}</p>
          <p className="mt-1.5 text-[16px] leading-snug text-tinta">{reason.text}</p>
          {reason.source ? <p className="mt-1.5 text-[13px] text-niebla">{reason.source}</p> : null}
        </div>
      ) : (
        <div className="flex-1" />
      )}
      <div className="mt-7 border-t border-linea pt-5">
        <KeyRow keys={pago.keys} />
      </div>
    </Link>
  );
}
