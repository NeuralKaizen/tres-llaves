// Las piezas del portal. Tres capas: el fondo gris, las tarjetas blancas encima y, más arriba, el folio abierto.
// Todo lo que se repite (una cifra, una fila de lista, una tarjeta) se arma aquí, para que se vea igual en todos
// los papeles.

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import type { Tone } from "@/lib/ui";

/** Una tarjeta blanca sobre el fondo gris. */
export const tarjeta = "rounded-[24px] bg-white shadow-[0_1px_2px_rgba(23,33,31,0.05),0_14px_36px_-22px_rgba(23,33,31,0.28)]";

/** La tarjeta de más arriba: el folio abierto. Más sombra, porque está encima de las demás. */
export const tarjetaAlta = "rounded-[28px] bg-white shadow-[0_2px_4px_rgba(23,33,31,0.05),0_30px_70px_-30px_rgba(23,33,31,0.45)]";

/** Un pozo dentro de una tarjeta: gris claro, sin sombra. */
export const pozo = "rounded-[18px] bg-papel";

export function Tarjeta({
  title,
  count,
  actions,
  children,
  className = "",
}: {
  title?: string;
  count?: number;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`${tarjeta} ${className}`}>
      {title ? (
        <header className="flex items-center justify-between gap-3 px-6 pt-5 pb-3">
          <h2 className="flex items-center gap-2 text-[15.5px] font-semibold text-tinta">
            {title}
            {count !== undefined ? <span className="num grid h-6 min-w-6 place-items-center rounded-full bg-piedra px-2 text-[12.5px] font-semibold text-niebla">{count}</span> : null}
          </h2>
          {actions}
        </header>
      ) : null}
      {children}
    </section>
  );
}

const tileTone: Record<Tone, string> = {
  ok: "bg-bosque-50 text-bosque-700",
  espera: "bg-maiz-50 text-maiz-800",
  alerta: "bg-alerta-50 text-alerta",
  neutral: "bg-piedra text-niebla",
};

/** El cuadrito con ícono al comienzo de una fila o una cifra. Su color es el estado de lo que acompaña. */
export function Tile({ icon: Icon, tone = "neutral", className = "size-10" }: { icon: LucideIcon; tone?: Tone; className?: string }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-full ${tileTone[tone]} ${className}`} aria-hidden>
      <Icon className="size-[45%]" strokeWidth={2} />
    </span>
  );
}

/** Una cifra en su tarjeta: qué es, cuánto y una línea que la explica. */
export function Cifra({ label, value, sub, icon, tone = "neutral", children }: { label: string; value: string; sub?: string; icon: LucideIcon; tone?: Tone; children?: ReactNode }) {
  return (
    <div className={`${tarjeta} flex flex-col p-5`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[14px] text-niebla">{label}</p>
        <Tile icon={icon} tone={tone} className="size-9" />
      </div>
      <p className="num mt-1 font-display text-[30px] leading-none font-semibold tracking-[-0.03em] text-tinta">{value}</p>
      {sub ? <p className="mt-2 text-[13.5px] leading-snug text-niebla">{sub}</p> : null}
      {children ? <div className="mt-auto pt-4">{children}</div> : null}
    </div>
  );
}

/** Una fila de lista: cuadrito, título con su línea y lo de la derecha. Con onClick es un botón y se marca cuando
 * es la abierta; sin onClick es una fila quieta. */
export function FilaLista({
  icon,
  tone,
  title,
  sub,
  right,
  selected = false,
  onClick,
}: {
  icon: LucideIcon;
  tone: Tone;
  title: ReactNode;
  sub?: ReactNode;
  right?: ReactNode;
  selected?: boolean;
  onClick?: () => void;
}) {
  // En el celular lo de la derecha baja debajo del texto, para que el título no se corte.
  const inner = (
    <>
      <Tile icon={icon} tone={tone} className="size-10 self-start sm:self-center" />
      <span className="min-w-0">
        <span className="block text-[15px] font-medium text-tinta sm:truncate">{title}</span>
        {sub ? <span className="mt-0.5 line-clamp-2 block text-[13.5px] leading-snug text-niebla">{sub}</span> : null}
      </span>
      {right ? (
        <span className="col-start-2 mt-1.5 flex flex-wrap items-baseline gap-x-3 sm:col-start-auto sm:mt-0 sm:block sm:text-right [&>*]:mt-0 sm:[&>*]:mt-0.5 sm:[&>*:first-child]:mt-0">
          {right}
        </span>
      ) : null}
    </>
  );
  const grid = "grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 px-3 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-4";
  if (!onClick) return <div className={grid}>{inner}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={selected ? "true" : undefined}
      className={`group ${grid} rounded-[18px] text-left transition-[background-color,box-shadow] duration-200 ${
        selected ? "bg-papel ring-1 ring-linea ring-inset" : "hover:bg-papel"
      }`}
    >
      {inner}
    </button>
  );
}
