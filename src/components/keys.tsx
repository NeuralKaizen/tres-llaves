import { Check, PackageCheck, ShieldCheck, Wallet, X, type LucideIcon } from "lucide-react";

import { KEYS, type Check as CheckItem, type KeyId, type KeyState, type KeyStatus } from "@/lib/llaves";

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

/** Las tres llaves en grande, unidas por una línea que se llena cuando giran. */
export function KeyTrack({ keys, dark = false }: { keys: Record<KeyId, Pick<KeyStatus, "state">>; dark?: boolean }) {
  return (
    <ol className="grid grid-cols-3">
      {KEYS.map((key, index) => {
        const Icon = KEY_ICONS[key.id];
        const state = keys[key.id].state;
        const next = KEYS[index + 1];
        const filled = state === "girada" && next && keys[next.id].state === "girada";
        return (
          <li key={key.id} className="relative flex flex-col items-start">
            {next ? (
              <span aria-hidden className={`absolute top-6 right-0 left-12 h-[2px] rounded-full ${dark ? "bg-white/15" : "bg-linea"}`}>
                <span
                  className={`block h-full rounded-full bg-maiz-400 transition-[width] duration-700 ease-salida ${filled ? "w-full" : "w-0"}`}
                />
              </span>
            ) : null}
            <span
              className={`relative grid size-12 place-items-center rounded-full transition-colors duration-500 ${
                dark && state === "espera" ? "bg-white/10 text-white/60 ring-1 ring-inset ring-white/20" : tile[state]
              }`}
            >
              <Icon className="size-5" strokeWidth={2.1} aria-hidden />
              {state !== "espera" ? (
                <span
                  className={`absolute -right-0.5 -bottom-0.5 grid size-[18px] place-items-center rounded-full ring-2 ${
                    dark ? "ring-bosque-950" : "ring-white"
                  } ${state === "girada" ? "bg-maiz-400 text-bosque-950" : "bg-alerta text-white"}`}
                >
                  {state === "girada" ? <Check className="size-3" strokeWidth={3} /> : <X className="size-3" strokeWidth={3} />}
                </span>
              ) : null}
            </span>
            <span className={`mt-3 font-display text-[17px] font-semibold tracking-[-0.02em] ${dark ? "text-white" : "text-tinta"}`}>
              {key.name}
            </span>
            <span
              className={`text-[13px] font-medium ${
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
