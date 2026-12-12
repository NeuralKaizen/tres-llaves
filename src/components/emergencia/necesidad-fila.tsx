import { RUBRO_ICONS } from "@/components/rubro-icon";
import { number, percent, rubroName } from "@/lib/llaves";
import { chip } from "@/lib/ui";
import type { NecesidadVista } from "@/lib/vista";

/**
 * Una necesidad del territorio: qué pidió la alcaldía, cuánto ya tiene quien lo compre, cuánto está en
 * convocatoria y cuánto no cubre nadie.
 */
export function NecesidadFila({ necesidad, showMunicipio = true }: { necesidad: NecesidadVista; showMunicipio?: boolean }) {
  const Icon = RUBRO_ICONS[necesidad.rubro];
  const covered = Math.min(necesidad.covered, necesidad.qty);
  const open = Math.min(necesidad.open, necesidad.qty - covered);
  const done = necesidad.pending === 0 && open === 0;
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-5 gap-y-3 py-5 md:grid-cols-[auto_minmax(0,1.2fr)_minmax(0,1fr)_9rem]">
      <span className="grid size-11 place-items-center rounded-2xl bg-white text-tinta ring-1 ring-linea ring-inset" aria-hidden>
        <Icon className="size-5" strokeWidth={1.8} />
      </span>
      <span className="min-w-0">
        <span className="block text-[16px] font-semibold text-tinta">
          {rubroName(necesidad.rubro)}
          {showMunicipio ? <span className="font-normal text-niebla"> en {necesidad.municipioName}</span> : null}
        </span>
        <span className="block text-[14px] text-niebla">
          {number(necesidad.qty)} {necesidad.unit} para {number(necesidad.families)} familias
        </span>
      </span>
      <span className="col-span-2 md:col-span-1">
        <span className="flex h-2.5 w-full overflow-hidden rounded-full bg-tinta/10" aria-hidden>
          <span className="h-full bg-tinta" style={{ width: `${(covered / necesidad.qty) * 100}%` }} />
          <span
            className="h-full bg-[repeating-linear-gradient(135deg,var(--color-humo)_0_4px,transparent_4px_8px)]"
            style={{ width: `${(open / necesidad.qty) * 100}%` }}
          />
        </span>
        <span className="mt-2 block text-[13.5px] text-niebla">
          {percent(covered, necesidad.qty)} % asignado
          {open > 0 ? `, ${number(open)} en convocatoria` : ""}
        </span>
      </span>
      <span className="col-span-2 md:col-span-1 md:text-right">
        {done ? (
          <span className={chip("neutral")}>Cubierta</span>
        ) : necesidad.pending > 0 ? (
          <span className="text-[14.5px] text-tinta">
            <span className="num font-semibold">{number(necesidad.pending)}</span> sin cubrir
          </span>
        ) : (
          <span className={chip("neutral")}>En convocatoria</span>
        )}
      </span>
    </li>
  );
}
