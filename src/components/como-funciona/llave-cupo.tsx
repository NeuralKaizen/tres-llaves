"use client";

import { motion, useReducedMotion } from "motion/react";
import { useMemo, useState } from "react";

import { useDemo } from "@/lib/demo";
import { isBlocked, money, RUBRO_IDS, topes, type RubroId } from "@/lib/llaves";
import { button, chip, lead } from "@/lib/ui";
import { vistaOf } from "@/lib/vista";

import { Llave } from "./llave";

const EMERGENCIA = "terremoto-2026";
/** Lo que se puede mover en la prueba: plata que entra o sale de la caja, y puntos para el rubro de la compra. */
const SALE_MAX = 2000;
const ENTRA_MAX = 5000;
const PASO_PLATA = 250;
const PUNTOS_MAX = 12;

/** Los porcentajes con `puntos` más para un rubro, quitados a los demás en proporción: siempre suman 100. */
function conPuntos(pcts: Record<RubroId, number>, id: RubroId, puntos: number): Record<RubroId, number> {
  const resto = 100 - pcts[id];
  const nuevo = pcts[id] + puntos;
  return Object.fromEntries(RUBRO_IDS.map((rubro) => [rubro, rubro === id ? nuevo : (pcts[rubro] * (100 - nuevo)) / resto])) as Record<RubroId, number>;
}

/**
 * La llave de Cupo, para girarla: la plata que entra o sale de la caja y el reparto por rubro mueven los topes con la
 * misma regla de la plataforma (`topes` de lib/llaves), y una compra real de la demo pasa o no pasa.
 */
export function LlaveCupo() {
  const demo = useDemo();
  const reduce = useReducedMotion();
  const view = useMemo(() => vistaOf(EMERGENCIA, demo), [demo]);
  const abiertas = view.convocatorias.filter((item) => item.status === "abierta" && item.rubro);
  const compra = abiertas.find((item) => view.rubros.find((rubro) => rubro.id === item.rubro)?.blocked) ?? abiertas[0];
  const rubroCompra: RubroId = compra?.rubro ?? "albergue";

  const [plata, setPlata] = useState(0);
  const [puntos, setPuntos] = useState(0);

  const cargas = view.rubros.map((rubro) => ({ id: rubro.id, assigned: rubro.assigned }));
  const calcular = (delta: number, extra: number) => {
    const pcts = conPuntos(view.pcts, rubroCompra, extra);
    return { pcts, topes: topes(view.totales.comprometido + delta, pcts, cargas) };
  };
  const ahora = calcular(plata, puntos);
  // La escala no se mueve con los controles: la del escenario más grande, para que las barras se comparen
  const mayor = topes(view.totales.comprometido + ENTRA_MAX, conPuntos(view.pcts, rubroCompra, PUNTOS_MAX), cargas);
  const escala = Math.max(...Object.values(mayor), ...cargas.map((carga) => carga.assigned));

  const filas = view.rubros.map((rubro) => {
    const tope = ahora.topes[rubro.id];
    return { ...rubro, tope, libre: Math.max(0, tope - rubro.assigned), lleno: isBlocked(tope, rubro.assigned), pct: ahora.pcts[rubro.id] };
  });
  const destino = filas.find((fila) => fila.id === rubroCompra);
  const pasa = Boolean(compra && destino && destino.libre >= compra.estimate);
  const movido = plata !== 0 || puntos !== 0;
  const transicion = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 120, damping: 22 };

  return (
    <Llave
      id="llave-cupo"
      tono="blanco"
      nombre="Cupo"
      foto="albergue"
      quien="La gira quien compra, con la firma del ordenador del gasto"
      texto="Cada rubro recibe su porcentaje de todo lo que comprometieron los actores. Cuando entra o sale plata, los topes se recalculan solos, nunca por debajo de lo ya asignado, y el rubro que se llena no admite más compras. Mueve la caja o el reparto y mira si la compra pasa."
    >
      <div className="grid gap-12 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-16">
        <div className="grid content-start gap-9">
          <label className="block">
            <span className="flex items-baseline justify-between gap-4 text-[15px] font-medium text-tinta">
              Plata que entra o sale de la caja
              <span className={`num font-display text-[20px] font-semibold ${plata < 0 ? "text-alerta" : "text-tinta"}`}>
                {plata === 0 ? "$0" : `${plata > 0 ? "+" : "−"}${money(Math.abs(plata))}`}
              </span>
            </span>
            <input
              type="range"
              min={-SALE_MAX}
              max={ENTRA_MAX}
              step={PASO_PLATA}
              value={plata}
              onChange={(event) => setPlata(Number(event.target.value))}
              className="mt-4 w-full accent-bosque-700"
            />
            <span className="mt-1 flex justify-between text-[13px] text-niebla">
              <span>Un aporte se cae</span>
              <span>Entra un aporte</span>
            </span>
          </label>

          <label className="block">
            <span className="flex items-baseline justify-between gap-4 text-[15px] font-medium text-tinta">
              Puntos para {destino?.name.toLowerCase() ?? "el rubro"}
              <span className="num font-display text-[20px] font-semibold text-tinta">{Math.round(destino?.pct ?? 0)} %</span>
            </span>
            <input type="range" min={0} max={PUNTOS_MAX} step={1} value={puntos} onChange={(event) => setPuntos(Number(event.target.value))} className="mt-4 w-full accent-bosque-700" />
            <span className="mt-1 block text-[13px] text-niebla">Coordinación cambia el reparto: los demás rubros ceden en proporción.</span>
          </label>

          {compra ? (
            <div className={`rounded-[20px] p-6 transition-colors duration-300 ${pasa ? "bg-bosque-50" : "bg-alerta-50"}`} aria-live="polite">
              <span className={chip(pasa ? "ok" : "alerta")}>{pasa ? "La compra pasa" : "La compra no pasa"}</span>
              <p className="mt-3 text-[17px] leading-snug font-semibold text-tinta">
                {compra.item} para {compra.necesidadVista?.municipioName ?? "el municipio"}, {money(compra.estimate)}
              </p>
              <p className="mt-1.5 text-[15px] leading-snug text-niebla">
                {destino?.name} tiene {money(destino?.libre ?? 0)} libres{pasa ? ": el cupo alcanza." : `. Faltan ${money(compra.estimate - (destino?.libre ?? 0))}.`}
              </p>
            </div>
          ) : null}

          {movido ? (
            <button
              type="button"
              onClick={() => {
                setPlata(0);
                setPuntos(0);
              }}
              className={`${button({ variant: "ghost", size: "sm" })} justify-self-start`}
            >
              Volver a como está hoy
            </button>
          ) : null}
        </div>

        <ul className="grid content-start gap-6" aria-label="Tope y lo asignado de cada rubro">
          {filas.map((fila) => (
            <li key={fila.id}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className={`text-[16px] font-semibold ${fila.id === rubroCompra ? "text-tinta" : "text-tinta/80"}`}>
                  {fila.name} <span className="num font-normal text-niebla">{Math.round(fila.pct)} %</span>
                </p>
                <p className={`num text-[14px] ${fila.lleno ? "font-semibold text-alerta" : "text-niebla"}`}>
                  {fila.lleno ? `Lleno: tope ${money(fila.tope)}, no admite más compras` : `Tope ${money(fila.tope)}, libres ${money(fila.libre)}`}
                </p>
              </div>
              <div className="relative mt-2 h-4 overflow-hidden rounded-full bg-piedra">
                <motion.span
                  className={`absolute inset-y-0 left-0 rounded-full ${fila.lleno ? "bg-alerta/25" : "bg-bosque-100"}`}
                  initial={false}
                  animate={{ width: `${(fila.tope / escala) * 100}%` }}
                  transition={transicion}
                />
                <span className={`absolute inset-y-0 left-0 rounded-full ${fila.lleno ? "bg-alerta" : "bg-bosque-700"}`} style={{ width: `${(fila.assigned / escala) * 100}%` }} />
              </div>
            </li>
          ))}
          <li className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-[13px] text-niebla">
            <span className="inline-flex items-center gap-2">
              <span className="size-3 rounded-full bg-bosque-700" aria-hidden /> Ya asignado
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="size-3 rounded-full bg-bosque-100" aria-hidden /> Libre hasta el tope
            </span>
            <span className="num">Total comprometido: {money(view.totales.comprometido + plata)}</span>
          </li>
        </ul>
      </div>
      <p className={`mt-12 max-w-[46rem] text-[15px] ${lead.replace(/text-\[[^\]]+\]/, "")}`}>
        Son los datos del terremoto en la demo. Nada de lo que muevas aquí se guarda.
      </p>
    </Llave>
  );
}
