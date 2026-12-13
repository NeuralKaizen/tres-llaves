// Cifras y barras del portal. La plata se muestra siempre igual: un total, una barra partida por estado y, debajo,
// cada parte con su punto de color. El color solo dice el estado.

import { money } from "@/lib/llaves";
import type { Plata } from "@/lib/portal/modelo";
import { dot, type Tone } from "@/lib/ui";

import { tarjeta } from "./piezas";

export interface Parte {
  label: string;
  value: number;
  /** El color del estado; "asignado" es lo comprometido que todavía no gira: gris oscuro, no verde. */
  tone: Tone | "asignado";
  /** Una línea debajo de la cifra, como "12 pagos". */
  sub?: string;
}

/** Las partes de la plata, de izquierda a derecha: lo girado, lo que espera, lo frenado y lo libre. */
export function partesDe(plata: Plata, libre = "Libre"): Parte[] {
  return [
    { label: "Girado", value: plata.girado, tone: "ok" },
    { label: "En espera", value: plata.espera, tone: "espera" },
    { label: "Frenado", value: plata.frenado, tone: "alerta" },
    { label: libre, value: plata.libre, tone: "neutral" },
  ];
}

const fill: Record<Parte["tone"], string> = { ok: "bg-bosque-700", espera: "bg-maiz-400", alerta: "bg-alerta", neutral: "bg-piedra", asignado: "bg-humo" };
const punto: Record<Parte["tone"], string> = { ...dot, asignado: "bg-humo" };

/** Una barra de partes. La parte neutra es lo que queda: va al final, en gris. */
export function Barra({ partes, className = "h-2.5" }: { partes: Parte[]; className?: string }) {
  const total = partes.reduce((sum, parte) => sum + parte.value, 0);
  if (total <= 0) return <div className={`rounded-full bg-piedra ${className}`} />;
  return (
    <div className={`flex gap-[3px] overflow-hidden rounded-full ${className}`} role="img" aria-label={partes.map((parte) => `${parte.label}: ${money(parte.value)}`).join(", ")}>
      {partes
        .filter((parte) => parte.value > 0)
        .map((parte) => (
          <span key={parte.label} className={fill[parte.tone]} style={{ width: `${(parte.value / total) * 100}%` }} />
        ))}
    </div>
  );
}

/** La plata en una tarjeta: el total arriba, la barra y cada parte debajo. */
export function Resumen({ label, value, partes, nota }: { label: string; value: number; partes: Parte[]; nota?: string }) {
  return (
    <section className={`${tarjeta} p-6`}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <p className="text-[14px] text-niebla">{label}</p>
          <p className="num mt-1 font-display text-[34px] leading-none font-semibold tracking-[-0.035em] text-tinta">{money(value)}</p>
        </div>
        {nota ? <p className="max-w-[22rem] text-[13.5px] leading-snug text-niebla sm:text-right sm:text-balance">{nota}</p> : null}
      </div>
      <Barra partes={partes} className="mt-5 h-3" />
      <dl className={`mt-5 grid grid-cols-2 gap-x-6 gap-y-4 ${partes.length === 4 ? "sm:grid-cols-4" : "sm:grid-cols-3"}`}>
        {partes.map((parte) => (
          <div key={parte.label}>
            <dt className="flex items-center gap-2 text-[13.5px] text-niebla">
              <span className={`size-2 rounded-full ${punto[parte.tone]}`} aria-hidden />
              {parte.label}
            </dt>
            <dd className="num mt-1 text-[19px] font-semibold tracking-[-0.01em] text-tinta">{money(parte.value)}</dd>
            {parte.sub ? <dd className="text-[13px] text-niebla">{parte.sub}</dd> : null}
          </div>
        ))}
      </dl>
    </section>
  );
}
