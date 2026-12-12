import { Check as CheckIcon, Clock3, KeyRound, X } from "lucide-react";

import { KEYS, type Check, type KeyId, type KeyState, type KeyStatus, type Phase } from "@/lib/llaves";
import { chip, dot, type Tone } from "@/lib/ui";

/* El estado de una llave siempre se dice igual: color, ícono y palabra. */

export const STATE_TONE: Record<KeyState, Tone> = { girada: "ok", espera: "espera", frenada: "alerta" };
export const STATE_WORD: Record<KeyState, string> = { girada: "Giró", espera: "Espera", frenada: "Frenada" };

export const PHASE_TONE: Record<Phase, Tone> = { pagada: "ok", espera: "espera", frenada: "alerta" };
export const PHASE_WORD: Record<Phase, string> = { pagada: "Girado", espera: "En espera", frenada: "Frenado" };

/** Ícono redondo de un estado. */
export function StateIcon({ state, className = "size-6" }: { state: KeyState; className?: string }) {
  const Icon = state === "girada" ? CheckIcon : state === "frenada" ? X : Clock3;
  const color = state === "girada" ? "bg-bosque-700 text-white" : state === "frenada" ? "bg-alerta text-white" : "bg-maiz-100 text-maiz-800";
  return (
    <span className={`grid shrink-0 place-items-center rounded-full ${color} ${className}`} aria-hidden>
      <Icon className="size-[58%]" strokeWidth={2.6} />
    </span>
  );
}

/** Tres puntos, uno por llave, en orden: cupo, datos, recibido. Para listas. */
export function KeyDots({ keys, className = "" }: { keys: Record<KeyId, KeyStatus>; className?: string }) {
  const text = KEYS.map((key) => `${key.name}: ${STATE_WORD[keys[key.id].state].toLowerCase()}`).join(", ");
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`} role="img" aria-label={text} title={text}>
      {KEYS.map((key) => {
        const state = keys[key.id].state;
        return (
          <span
            key={key.id}
            className={`size-2.5 rounded-full ${dot[STATE_TONE[state]]} ${state === "espera" ? "animate-espera" : ""}`}
          />
        );
      })}
    </span>
  );
}

/** Las tres llaves con su nombre y su estado, en una fila. */
export function KeyRow({ keys, dark = false }: { keys: Record<KeyId, KeyStatus>; dark?: boolean }) {
  return (
    <ol className="grid grid-cols-3 gap-2">
      {KEYS.map((key) => {
        const state = keys[key.id].state;
        return (
          <li key={key.id} className="flex items-center gap-2.5">
            <StateIcon state={state} className="size-7" />
            <span className="min-w-0 leading-tight">
              <span className={`block text-[14.5px] font-semibold ${dark ? "text-white" : "text-tinta"}`}>{key.name}</span>
              <span
                className={`block text-[13px] ${
                  state === "frenada" ? (dark ? "text-[#ffb4aa]" : "text-alerta") : dark ? "text-white/60" : "text-niebla"
                }`}
              >
                {STATE_WORD[state]}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** En qué va un pago: girado, en espera, frenado o rechazado. */
export function PhaseChip({ phase, rejected = false }: { phase: Phase; rejected?: boolean }) {
  if (rejected) return <span className={chip("neutral")}>Rechazado</span>;
  return (
    <span className={chip(PHASE_TONE[phase])}>
      <span className={`size-1.5 rounded-full ${dot[PHASE_TONE[phase]]}`} aria-hidden />
      {PHASE_WORD[phase]}
    </span>
  );
}

/** Las revisiones de una llave, cada una con su fuente. */
export function CheckList({ checks, dark = false }: { checks: Check[]; dark?: boolean }) {
  return (
    <ul className="space-y-3">
      {checks.map((check, index) => (
        <li key={index} className="flex gap-3">
          <StateIcon state={check.state} className="mt-0.5 size-5" />
          <span className="min-w-0">
            <span className={`block text-[15px] leading-snug ${dark ? "text-white" : "text-tinta"}`}>{check.text}</span>
            {check.source ? (
              <span className={`mt-0.5 block text-[13px] ${dark ? "text-white/55" : "text-niebla"}`}>{check.source}</span>
            ) : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** La marca: una llave. */
export function KeyMark({ className = "size-9", light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={`grid place-items-center rounded-xl ${light ? "bg-white text-tinta" : "bg-bosque-700 text-white"} ${className}`} aria-hidden>
      <KeyRound className="size-[50%]" strokeWidth={2.3} />
    </span>
  );
}
