import type { Emergencia } from "@/lib/datos";
import { BANDS, money, NEW_COMPANY_CAP } from "@/lib/llaves";
import { deDesastre, desastreDe } from "@/lib/proveedor/inscripcion";

/**
 * La regla del tiempo en barras: cuánto puede vender una empresa según el día en que se inscribe, y el tope
 * de las que se crearon después del desastre. Resalta el tramo en el que queda la empresa.
 */
export function ReglaDelTiempo({ emergencia, tramo, marca, track = "bg-piedra" }: { emergencia: Emergencia; tramo?: number | "nueva"; marca?: string; track?: string }) {
  const max = BANDS[0].cap;
  const filas = [
    ...BANDS.map((band, index) => ({
      id: index as number | "nueva",
      label: index === 0 ? "Inscrita en los primeros 30 días" : band.label,
      cap: band.cap,
      note: undefined as string | undefined,
    })),
    { id: "nueva" as const, label: `Creada después ${deDesastre(desastreDe(emergencia))}`, cap: NEW_COMPANY_CAP, note: "y la revisa una persona" },
  ];
  return (
    <ul className="space-y-4">
      {filas.map((fila) => {
        const on = fila.id === tramo;
        return (
          <li key={String(fila.id)} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2 md:grid-cols-[17rem_minmax(0,1fr)_12rem]">
            <span className={`text-[15px] ${on ? "font-semibold text-tinta" : "text-niebla"}`}>
              {fila.label}
              {on && marca ? <span className="mt-0.5 block text-[13px] font-medium text-niebla">{marca}</span> : null}
            </span>
            <span className={`col-span-2 row-start-2 h-3 overflow-hidden rounded-full md:col-span-1 md:row-start-auto ${track}`}>
              <span
                className={`block h-full rounded-full transition-[width,background-color] duration-700 ${on ? "bg-tinta" : "bg-humo/70"}`}
                style={{ width: `${Math.max((fila.cap / max) * 100, 1.5)}%` }}
              />
            </span>
            <span className="text-right">
              <span className={`num font-display text-[22px] font-semibold tracking-[-0.03em] ${on ? "text-tinta" : "text-niebla"}`}>{money(fila.cap)}</span>
              {fila.note ? <span className="block text-[13px] text-niebla">{fila.note}</span> : null}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
