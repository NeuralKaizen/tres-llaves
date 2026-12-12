"use client";

import { Check as CheckIcon, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

import { dateLong, money, rubroName, type Check, type ProviderStatus, type RubroId } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";
import { digitsOf, formatNit } from "@/lib/proveedor/inscripcion";
import { card } from "@/lib/ui";

import { Sello } from "./capitulo";

export interface DatosExpediente {
  nit: string;
  name: string;
  sells: string;
  rubros: RubroId[];
  founded: string;
  registered?: string;
}

/** Lo que dice el sello de una revisión: la fuente, en una o dos palabras. */
function selloDe(check: Check): string {
  const source = check.source ?? "";
  if (source === "Jev") return `Jev ${check.text.match(/(\d+)\s*%/)?.[1] ?? ""} %`;
  if (source.includes("RUES")) return /constituy|matricul/i.test(check.text) ? "Fecha" : "RUES";
  if (source.includes("DIAN")) return "DIAN";
  if (/Procuradur|Contralor/.test(source)) return "Sanciones";
  if (source.includes("SECOP")) return "SECOP";
  return "Formulario";
}

const PENDIENTES = ["RUES", "DIAN", "Procuraduría y Contraloría", "Jev"];

const FINAL: Record<ProviderStatus, { word: string; state: "girada" | "espera" | "frenada" }> = {
  validado: { word: "Validada", state: "girada" },
  revision: { word: "En revisión", state: "espera" },
  rechazado: { word: "Rechazada", state: "frenada" },
};

/** Segundos entre un sello y el siguiente cuando las revisiones corren. */
export const PASO = 0.55;

/**
 * El expediente de una empresa: sus datos y un sello por cada revisión. Mientras se llena el formulario, el
 * expediente se escribe solo; al revisar, los sellos caen uno a uno y al final el sello del resultado.
 */
export function Expediente({
  datos,
  checks,
  status,
  cap,
  emergenciaName,
  still = false,
}: {
  datos: DatosExpediente;
  checks?: Check[];
  status?: ProviderStatus;
  cap?: number;
  emergenciaName?: string;
  /** Sin animación: la ficha de una empresa ya inscrita. */
  still?: boolean;
}) {
  const reduce = useReducedMotion();
  const quiet = still || reduce;
  const numero = digitsOf(datos.nit).length >= 5 ? `PRV-${digitsOf(datos.nit).slice(-5, -1)}` : "PRV-····";
  const vacio = <span className="text-humo">Sin escribir</span>;
  const final = status ? FINAL[status] : undefined;
  const fin = (checks?.length ?? 0) * PASO + 0.2;

  return (
    <div className={`${card} recibo-borde relative overflow-hidden p-8 pb-14`}>
      <div className="flex items-center justify-between gap-4">
        <span className="text-[14px] font-medium text-niebla">Expediente de proveedor</span>
        <span className="num text-[14px] font-medium text-niebla">{numero}</span>
      </div>
      <p className={`mt-4 font-display text-[28px] leading-[1.08] font-semibold tracking-[-0.03em] ${datos.name.trim() ? "text-tinta" : "text-humo"}`}>
        {datos.name.trim() || "Razón social"}
      </p>
      <dl className="mt-6 space-y-2.5 border-t border-dashed border-linea pt-5 text-[14.5px]">
        {[
          ["NIT", digitsOf(datos.nit) ? formatNit(datos.nit) : null],
          ["Vende", datos.sells.trim() || null],
          ["Rubros", datos.rubros.length ? datos.rubros.map(rubroName).join(", ") : null],
          ["Constituida", /^\d{4}-\d{2}-\d{2}$/.test(datos.founded) ? dateLong(datos.founded) : null],
          ...(datos.registered ? [["Inscrita", dateLong(datos.registered)]] : []),
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between gap-6">
            <dt className="shrink-0 text-niebla">{label}</dt>
            <dd className="num text-right text-tinta">{value ?? vacio}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-7 border-t border-dashed border-linea pt-6">
        <p className="text-[14px] font-medium text-niebla">{checks?.length ? "Revisiones" : "Lo que se va a revisar"}</p>
        <ul className="mt-4 space-y-4">
          {checks?.length
            ? checks.map((check, index) => (
                <motion.li
                  key={`${check.source}-${index}`}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4"
                  initial={quiet ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * PASO, duration: 0.3, ease: easeSalida }}
                >
                  <span className="min-w-0">
                    <span className="block text-[12.5px] text-niebla">{check.source}</span>
                    <span className="block text-[14.5px] leading-snug text-tinta">{check.text}</span>
                  </span>
                  <Sello state={check.state} size="sm" delay={index * PASO + 0.2} still={still} rotate={index % 2 ? 4 : -6}>
                    {check.state === "girada" ? <CheckIcon className="size-3.5" strokeWidth={3} aria-hidden /> : <X className="size-3.5" strokeWidth={3} aria-hidden />}
                    {selloDe(check)}
                  </Sello>
                </motion.li>
              ))
            : PENDIENTES.map((name) => (
                <li key={name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
                  <span className="text-[14.5px] text-niebla">{name}</span>
                  <span className="h-7 w-20 rounded-[8px] border-2 border-dashed border-linea" aria-hidden />
                </li>
              ))}
        </ul>
      </div>

      {final ? (
        <div className="mt-8 flex flex-wrap items-end justify-between gap-5 border-t border-dashed border-linea pt-7">
          <Sello state={final.state} size="lg" delay={fin} still={still} rotate={-8}>
            {final.word}
          </Sello>
          {cap !== undefined ? (
            <motion.div
              className="text-right"
              initial={quiet ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: fin + 0.35, duration: 0.4 }}
            >
              <p className="text-[13.5px] text-niebla">Tope en {emergenciaName ?? "esta emergencia"}</p>
              <p className="num font-display text-[30px] leading-none font-semibold tracking-[-0.035em] text-tinta">{money(cap)}</p>
            </motion.div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
