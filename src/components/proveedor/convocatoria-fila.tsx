import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";

import { RUBRO_ICONS } from "@/components/rubro-icon";
import { dateShort, money, number, pesos } from "@/lib/llaves";
import { button, chip } from "@/lib/ui";
import type { ConvocatoriaVista } from "@/lib/vista";

import { plural } from "./comun";

/** "Kit de agua potable" → "kit". */
export const unidadConvocatoria = (convocatoria: ConvocatoriaVista) => convocatoria.item.split(" ")[0].toLowerCase();

/** "20.000 kits de agua para Tadó". */
export const tituloConvocatoria = (convocatoria: ConvocatoriaVista) =>
  `${number(convocatoria.qty)} ${convocatoria.unit} para ${convocatoria.necesidadVista?.municipioName ?? "el territorio"}`;

/** Una convocatoria abierta en una lista: qué se compra, para dónde, a qué precio de referencia y cuándo cierra. */
export function ConvocatoriaFila({ convocatoria, postulada }: { convocatoria: ConvocatoriaVista; postulada: boolean }) {
  const Icon = convocatoria.rubro ? RUBRO_ICONS[convocatoria.rubro] : null;
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-5 gap-y-3 py-6 md:grid-cols-[auto_minmax(0,1.5fr)_minmax(0,1fr)_7rem_10.5rem]">
      <span className="grid size-11 place-items-center rounded-2xl bg-piedra text-tinta" aria-hidden>
        {Icon ? <Icon className="size-5" strokeWidth={1.8} /> : null}
      </span>
      <span className="min-w-0">
        <span className="block text-[16px] font-semibold text-tinta">{tituloConvocatoria(convocatoria)}</span>
        <span className="mt-0.5 block text-[14px] text-niebla">
          Compra {convocatoria.buyerName}. Cierra el {dateShort(convocatoria.closes)}
        </span>
      </span>
      <span className="col-start-2 min-w-0 md:col-start-auto">
        <span className="block text-[15px] text-tinta">
          Referencia <span className="num font-semibold">{pesos(convocatoria.refPrice)}</span> por {unidadConvocatoria(convocatoria)}
        </span>
        <span className="mt-0.5 block text-[14px] text-niebla">
          {convocatoria.ofertas.length ? `${plural(convocatoria.ofertas.length, "oferta", "ofertas")} hasta ahora` : "Nadie se ha postulado"}
        </span>
      </span>
      <span className="col-start-2 md:col-start-auto md:text-right">
        <span className="num block font-display text-[20px] font-semibold tracking-[-0.02em] text-tinta">{money(convocatoria.estimate)}</span>
        <span className="block text-[13px] text-niebla">a la referencia</span>
      </span>
      <span className="col-start-2 md:col-start-auto md:flex md:justify-end">
        {postulada ? (
          <Link href={`/proveedor/convocatorias?convocatoria=${convocatoria.id}`} className={`${chip("neutral")} hover:text-tinta`}>
            <Check className="size-3.5" aria-hidden />
            Ya te postulaste
          </Link>
        ) : (
          <Link href={`/proveedor/convocatorias?convocatoria=${convocatoria.id}`} className={button({ variant: "secondary", size: "sm" })}>
            Postularme
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
        )}
      </span>
    </li>
  );
}
