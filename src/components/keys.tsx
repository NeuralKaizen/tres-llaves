"use client";

import { Check, PackageCheck, ShieldCheck, Wallet, X, type LucideIcon } from "lucide-react";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { KEYS, type Check as CheckItem, type KeyId, type KeyState, type KeyStatus } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";

export const KEY_ICONS: Record<KeyId, LucideIcon> = { cupo: Wallet, datos: ShieldCheck, recibido: PackageCheck };

export const STATE_LABEL: Record<KeyState, string> = { girada: "Giró", espera: "Espera", frenada: "Frenada" };

const tile: Record<KeyState, string> = {
  girada: "bg-bosque-800 text-maiz-400",
  espera: "bg-white text-niebla ring-1 ring-inset ring-linea",
  frenada: "bg-alerta-50 text-alerta ring-1 ring-inset ring-alerta/30",
};

/** Las tres llaves en pequeño, para filas y tarjetas. */
export function KeyDots({ keys, size = "md" }: { keys: Record<KeyId, Pick<KeyStatus, "state">>; size?: "sm" | "md" }) {
  const box = size === "sm" ? "size-7" : "size-9";
  const icon = size === "sm" ? "size-3.5" : "size-[17px]";
  return (
    <ul className="flex items-center gap-1.5" aria-label="Llaves">
      {KEYS.map((key) => {
        const Icon = KEY_ICONS[key.id];
        const state = keys[key.id].state;
        return (
          <li
            key={key.id}
            title={`${key.name}: ${STATE_LABEL[state].toLowerCase()}`}
            className={`grid ${box} place-items-center rounded-full transition-colors duration-500 ${tile[state]}`}
          >
            <Icon className={icon} strokeWidth={2.1} aria-hidden />
            <span className="sr-only">
              Llave {key.of}: {STATE_LABEL[state].toLowerCase()}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Las tres llaves en grande, unidas por una línea que se llena cuando giran. Cuando una llave gira, su ícono da el
 * cuarto de vuelta de una llave en la cerradura y aparece la marca; la primera llave que falta late suave.
 */
export function KeyTrack({ keys, dark = false }: { keys: Record<KeyId, Pick<KeyStatus, "state">>; dark?: boolean }) {
  const reduce = useReducedMotion();
  const pending = KEYS.find((key) => keys[key.id].state === "espera")?.id;
  const stopped = KEYS.some((key) => keys[key.id].state === "frenada");
  return (
    <ol className="grid grid-cols-3">
      {KEYS.map((key, index) => {
        const Icon = KEY_ICONS[key.id];
        const state = keys[key.id].state;
        const next = KEYS[index + 1];
        const filled = state === "girada" && next && keys[next.id].state !== "espera";
        return (
          <li key={key.id} className="relative flex flex-col items-start">
            {next ? (
              <span aria-hidden className={`absolute top-6 right-1 left-14 h-[2px] rounded-full ${dark ? "bg-white/15" : "bg-linea"}`}>
                <motion.span
                  initial={false}
                  animate={{ scaleX: filled ? 1 : 0 }}
                  transition={{ duration: reduce ? 0 : 0.7, ease: easeSalida }}
                  className={`block h-full origin-left rounded-full ${next && keys[next.id].state === "frenada" ? "bg-alerta/60" : "bg-maiz-400"}`}
                />
              </span>
            ) : null}
            <span
              className={`relative grid size-12 place-items-center rounded-full transition-colors duration-500 ${
                dark && state === "espera" ? "bg-white/10 text-white/60 ring-1 ring-inset ring-white/20" : tile[state]
              } ${pending === key.id && !stopped && !reduce ? "animate-espera" : ""}`}
            >
              <motion.span
                key={state}
                initial={reduce || state !== "girada" ? false : { rotate: -90, scale: 0.7 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 260, damping: 16 }}
                className="grid place-items-center"
              >
                <Icon className="size-5" strokeWidth={2.1} aria-hidden />
              </motion.span>
              <AnimatePresence initial={false}>
                {state !== "espera" ? (
                  <motion.span
                    key={state}
                    initial={reduce ? false : { scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 420, damping: 18, delay: reduce ? 0 : 0.12 }}
                    className={`absolute -right-0.5 -bottom-0.5 grid size-[18px] place-items-center rounded-full ring-2 ${
                      dark ? "ring-bosque-950" : "ring-white"
                    } ${state === "girada" ? "bg-maiz-400 text-bosque-950" : "bg-alerta text-white"}`}
                  >
                    {state === "girada" ? <Check className="size-3" strokeWidth={3} /> : <X className="size-3" strokeWidth={3} />}
                  </motion.span>
                ) : null}
              </AnimatePresence>
            </span>
            <span className={`mt-3 font-display text-[17px] font-semibold tracking-[-0.02em] ${dark ? "text-white" : "text-tinta"}`}>
              {key.name}
            </span>
            <span
              className={`text-[13px] font-medium transition-colors duration-500 ${
                state === "girada"
                  ? dark
                    ? "text-maiz-400"
                    : "text-bosque-700"
                  : state === "frenada"
                    ? "text-alerta"
                    : dark
                      ? "text-white/55"
                      : "text-niebla"
              }`}
            >
              {STATE_LABEL[state]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Lista de revisiones con su fuente. */
export function CheckList({ checks, dark = false }: { checks: CheckItem[]; dark?: boolean }) {
  return (
    <ul className="space-y-2.5">
      {checks.map((check) => (
        <li key={check.text} className="flex gap-2.5 text-[14.5px] leading-snug">
          <span
            aria-hidden
            className={`mt-[0.45em] size-2 shrink-0 rounded-full ${
              check.state === "girada"
                ? dark
                  ? "bg-maiz-400"
                  : "bg-bosque-600"
                : check.state === "frenada"
                  ? "bg-alerta"
                  : dark
                    ? "ring-1 ring-white/40"
                    : "ring-1 ring-niebla/50"
            }`}
          />
          <span>
            <span className={check.state === "frenada" ? "text-alerta" : dark ? "text-white/90" : "text-tinta"}>{check.text}</span>
            {check.source ? <span className={`block text-[12.5px] ${dark ? "text-white/50" : "text-niebla"}`}>{check.source}</span> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}
