"use client";

// La lista de pagos: la misma para todos los papeles. Cambia la contraparte (a quién le compras o a quién le
// vendes) y qué cuenta como "te toca". Un clic en una fila abre su folio al lado.


import { KeyDots, StateIcon, STATE_WORD } from "@/components/base/llaves";
import { KEYS, money, number } from "@/lib/llaves";
import type { Rol } from "@/lib/portal/cuentas";
import { contraparte, esTuTurno, LLAVE_DE, recibidas } from "@/lib/portal/modelo";
import type { Pago } from "@/lib/vista";

import { useFolio } from "./folio";
import { Tarjeta } from "./piezas";

export type Filtro = "todos" | "tuyos" | "espera" | "frenada" | "pagada";

/** Quién mira la tabla: su papel y si firma. Lo que "te toca" depende de los dos. */
type Quien = { rol: Rol; firma?: boolean };

const FILTROS: { id: Filtro; label: string; test: (pago: Pago, quien: Quien) => boolean }[] = [
  { id: "todos", label: "Todos", test: () => true },
  { id: "tuyos", label: "Te toca", test: (pago, quien) => esTuTurno(pago, quien) },
  { id: "espera", label: "En espera", test: (pago) => !pago.rejected && pago.phase === "espera" },
  { id: "frenada", label: "Frenados", test: (pago) => !pago.rejected && pago.phase === "frenada" },
  { id: "pagada", label: "Girados", test: (pago) => !pago.rejected && pago.phase === "pagada" },
];

/** Los pagos del filtro, del más nuevo al más viejo. */
export function filtrar(pagos: Pago[], filtro: Filtro, quien: Quien): Pago[] {
  const test = FILTROS.find((item) => item.id === filtro)!.test;
  return [...pagos].sort((a, b) => b.entrega.folio.localeCompare(a.entrega.folio)).filter((pago) => test(pago, quien));
}

/** Las columnas de la tabla: la entrega, una por llave y el monto. En el celular, las llaves van en puntos. */
const COLUMNAS = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 sm:grid-cols-[minmax(0,1fr)_64px_64px_64px_88px] sm:gap-x-1";

export function ListaPagos({
  pagos,
  quien,
  filtro,
  onFiltro,
  actual,
}: {
  pagos: Pago[];
  quien: Quien;
  filtro: Filtro;
  onFiltro: (filtro: Filtro) => void;
  actual: string | null;
}) {
  const { abrir } = useFolio();
  const { rol } = quien;
  const visibles = filtrar(pagos, filtro, quien);
  // A quien no gira ninguna llave nunca le toca nada: el financiador y quien compra, que elige pero no firma.
  const filtros = FILTROS.filter((item) => item.id !== "tuyos" || (rol !== "financiador" && !(rol === "ejecutor" && !quien.firma)));
  const mia = LLAVE_DE[rol];

  return (
    <Tarjeta>
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 pt-5 pb-3">
        <h2 className="text-[15.5px] font-semibold text-tinta">Pagos</h2>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar los pagos">
          {filtros.map((item) => {
            const count = filtrar(pagos, item.id, quien).length;
            const activo = filtro === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onFiltro(item.id)}
                aria-pressed={activo}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13.5px] font-medium transition-colors ${
                  activo ? "bg-tinta text-white" : "bg-papel text-niebla hover:bg-piedra hover:text-tinta"
                }`}
              >
                {item.label}
                <span className={`num ${activo ? "text-white/60" : "text-humo"}`}>{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {visibles.length === 0 ? (
        <p className="mx-6 mb-6 rounded-[18px] bg-papel px-5 py-5 text-[14.5px] text-niebla">No hay pagos con este filtro.</p>
      ) : (
        <div className="px-3 pb-3">
          <div className={`${COLUMNAS} hidden px-3 pt-1 pb-2 text-[12.5px] text-niebla sm:grid`} aria-hidden>
            <span>Entrega</span>
            {KEYS.map((key) => (
              <span key={key.id} className={`text-center ${key.id === mia ? "font-semibold text-tinta" : ""}`}>
                {key.name}
              </span>
            ))}
            <span className="text-right">Monto</span>
          </div>
          <ul className="border-t border-linea">
            {visibles.map((pago) => {
              const parcial = !pago.rejected && pago.phase !== "pagada" && recibidas(pago) > 0 && recibidas(pago) < pago.entrega.qty;
              const selected = actual === pago.entrega.folio;
              const tuyo = esTuTurno(pago, quien);
              return (
                <li key={pago.entrega.id} className="border-b border-linea last:border-0">
                  <button
                    type="button"
                    onClick={() => abrir(pago.entrega.folio)}
                    aria-current={selected ? "true" : undefined}
                    className={`${COLUMNAS} my-1 w-full rounded-[16px] px-3 py-2.5 text-left transition-colors duration-200 ${selected ? "bg-papel ring-1 ring-linea ring-inset" : "hover:bg-papel"} ${pago.rejected ? "opacity-55" : ""}`}
                  >
                    <span className="min-w-0">
                      <span className="block text-[15px] leading-[1.3] font-medium text-tinta">
                        {pago.asignacion.title}
                        <span className="font-normal text-niebla">, entrega {pago.entrega.n}</span>
                      </span>
                      <span className="mt-0.5 block text-[13px] leading-[1.4] text-niebla">
                        <span className="num">{pago.entrega.folio}</span>, {contraparte(pago, rol)}, {number(pago.entrega.qty)} {pago.asignacion.unit}
                        {parcial ? <span className="text-maiz-800">, llegaron {number(recibidas(pago))}</span> : null}
                        {pago.rejected ? ", anulado" : null}
                      </span>
                      <KeyDots keys={pago.keys} className="mt-2 sm:hidden" />
                    </span>
                    {KEYS.map((key) => {
                      const state = pago.keys[key.id].state;
                      return (
                        <span key={key.id} className="hidden justify-center sm:flex" title={`${key.name}: ${STATE_WORD[state].toLowerCase()}`}>
                          <span className={`rounded-full ${tuyo && key.id === mia ? "animate-espera" : ""}`}>
                            <StateIcon state={state} className="size-[22px]" />
                          </span>
                        </span>
                      );
                    })}
                    <span className="num self-start text-right text-[15px] font-semibold whitespace-nowrap text-tinta sm:self-center">{money(pago.entrega.amount)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Tarjeta>
  );
}
