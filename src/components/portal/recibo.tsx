"use client";

// El recibo de un pago, el mismo de "Así viaja un peso" en la portada: el folio, cuánto, para qué, quién paga y
// quién vende, la factura, el recibido y las tres llaves. La llave de quien mira dice qué le toca. Debajo va lo
// que se hace con él, si hay algo.

import { X } from "lucide-react";
import type { ReactNode } from "react";

import { StateIcon } from "@/components/base/llaves";
import { actorName } from "@/lib/datos";
import { dateShort, KEYS, money, number, type KeyState } from "@/lib/llaves";
import type { Rol } from "@/lib/portal/cuentas";
import { ejecutorDe, fuenteDe, LLAVE_DE, proveedorDe, turnoDe } from "@/lib/portal/modelo";
import { card } from "@/lib/ui";
import type { Pago } from "@/lib/vista";

const ESTADO: Record<KeyState, string> = { girada: "Giró", espera: "Espera", frenada: "Frenada" };
/** Lo que le falta a quien mira, dicho en su llave. */
const TU_PARTE: Record<Rol, string> = { ejecutor: "Tu firma", proveedor: "Tu factura", financiador: "Tu firma" };

function Sello({ pago, rol, tuTurno }: { pago: Pago; rol: Rol; tuTurno: boolean }) {
  const base = "inline-flex h-7 items-center rounded-full px-3 text-[13px] font-semibold whitespace-nowrap";
  if (pago.rejected) return <span className={`${base} bg-piedra text-niebla`}>Anulado</span>;
  if (pago.phase === "pagada") return <span className={`${base} bg-bosque-50 text-bosque-700`}>Girado{pago.entrega.paid ? `, ${dateShort(pago.entrega.paid)}` : ""}</span>;
  if (pago.phase === "frenada") return <span className={`${base} bg-alerta-50 text-alerta`}>Frenado</span>;
  if (tuTurno) return <span className={`${base} bg-maiz-50 text-maiz-800`}>{rol === "proveedor" ? "Espera tu factura" : "Espera tu firma"}</span>;
  return <span className={`${base} bg-piedra text-niebla`}>{turnoDe(pago) === "ejecutor" ? "Espera la firma" : "En espera"}</span>;
}

export function Recibo({
  pago,
  rol,
  tuTurno = turnoDe(pago) === rol,
  children,
  onClose,
  className = "",
}: {
  pago: Pago;
  rol: Rol;
  /** Si el pago espera a quien mira. Quien compra no firma: para él, la orden espera a otro. */
  tuTurno?: boolean;
  children?: ReactNode;
  onClose?: () => void;
  className?: string;
}) {
  const { asignacion, entrega, municipio } = pago;
  const tuya = LLAVE_DE[rol];
  const filas: [string, ReactNode][] = [
    ["Para", `${number(entrega.qty)} ${asignacion.unit}${municipio ? ` en ${municipio.name}` : ""}`],
    // A quien compra no hace falta decirle que compra él; al financiador y al proveedor sí les importa quién
    ...(rol === "ejecutor" ? [] : ([["Compra", actorName(ejecutorDe(pago))]] as [string, ReactNode][])),
    ["Paga", actorName(fuenteDe(pago))],
    ["Vende", proveedorDe(pago)],
    ["Factura", entrega.invoice ? `${entrega.invoice.number}, ${dateShort(entrega.invoice.date)}` : <span className="text-humo">Falta</span>],
    ["Recibió", entrega.received ? `${number(entrega.received.qty)}, el ${dateShort(entrega.received.date)}` : <span className="text-humo">Falta</span>],
  ];
  return (
    <article className={`${card} recibo-borde p-6 pb-9 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <span className="num text-[14px] font-medium text-niebla">{entrega.folio}</span>
        <span className="flex items-center gap-1.5">
          <Sello pago={pago} rol={rol} tuTurno={tuTurno} />
          {onClose ? (
            <button type="button" onClick={onClose} aria-label="Cerrar" className="-mr-2 grid size-8 place-items-center rounded-full text-niebla transition-colors hover:bg-piedra hover:text-tinta">
              <X className="size-4" aria-hidden />
            </button>
          ) : null}
        </span>
      </div>
      <p className="num mt-3.5 font-display text-[46px] leading-none font-semibold tracking-[-0.045em] text-tinta">{money(entrega.amount)}</p>
      <p className="mt-1.5 text-[15px] text-niebla">
        {asignacion.title}, entrega {entrega.n}
      </p>
      <dl className="mt-[18px] grid gap-[9px] border-t border-dashed border-linea pt-4 text-[14.5px]">
        {filas.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-5">
            <dt className="text-niebla">{label}</dt>
            <dd className="text-right text-tinta">{value}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-5 grid grid-cols-3 border-t border-dashed border-linea pt-[18px] text-center">
        {KEYS.map((key) => {
          const state = pago.keys[key.id].state;
          const mia = key.id === tuya && state === "espera" && tuTurno;
          return (
            <li key={key.id} className="flex flex-col items-center gap-1.5">
              <span className={`rounded-full ${mia ? "animate-espera" : ""}`}>
                <StateIcon state={state} className="size-11" />
              </span>
              <span className="text-[14px] font-semibold text-tinta">{key.name}</span>
              <span className={`-mt-1 text-[12.5px] ${mia ? "font-semibold text-maiz-800" : "text-niebla"}`}>{mia ? TU_PARTE[rol] : ESTADO[state]}</span>
            </li>
          );
        })}
      </ul>
      {children ? <div className="mt-[22px]">{children}</div> : null}
    </article>
  );
}
