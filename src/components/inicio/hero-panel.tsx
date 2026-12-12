"use client";

import { ArrowRight, MapPin } from "lucide-react";
import Link from "next/link";

import { KeyTrack } from "@/components/keys";
import { findProvider, findRow, money, phaseOf } from "@/lib/llaves";
import { keysOf, useDemo } from "@/lib/store";

const ROW = findRow("agua-tado-3")!;

/** Tarjeta de vidrio del inicio: una entrega real de la demo con sus tres llaves, en vivo. */
export function HeroPanel() {
  const demo = useDemo();
  const keys = keysOf(ROW.delivery, demo);
  const paid = phaseOf(keys) === "pagada";
  const provider = findProvider(ROW.assignment.provider)?.name ?? "";

  return (
    <div className="relative">
      <div className="flex flex-col rounded-[28px] bg-bosque-950/45 p-6 text-white ring-1 ring-white/15 backdrop-blur-[18px] backdrop-saturate-[1.2]">
        <div className="flex items-center justify-between gap-3 text-[11px] font-semibold tracking-[0.14em] text-white/60 uppercase">
          <span>{paid ? "Entrega pagada" : "Entrega en curso"}</span>
          <span className="tracking-normal normal-case">Hoy</span>
        </div>
        <p className="mt-3 font-display text-[22px] font-semibold tracking-[-0.025em]">{ROW.assignment.title}</p>
        <p className="mt-1 flex items-center gap-1.5 text-[13px] text-white/65">
          <MapPin className="size-3.5" aria-hidden /> {ROW.assignment.municipality}, Chocó. {provider}
        </p>
        <p className="mt-3 text-[14.5px] leading-snug text-white/85">
          Entrega {ROW.delivery.n} de {ROW.assignment.deliveries.length}: {ROW.delivery.qty} kits de agua.{" "}
          {paid ? "Giraron las tres llaves." : "Falta que la junta de Tadó confirme que llegó."}
        </p>
        <div className="mt-5">
          <KeyTrack keys={keys} dark />
        </div>
        <div className="mt-5 flex items-center justify-between gap-4 border-t border-white/12 pt-4">
          <p>
            <span className={`num font-display text-[26px] font-semibold tracking-[-0.03em] ${paid ? "text-maiz-400" : "text-white"}`}>
              {money(ROW.delivery.amount)}
            </span>
            <span className="ml-2 text-[13px] text-white/60">{paid ? "girados" : "en la caja"}</span>
          </p>
          <Link
            href={paid ? "/asignaciones" : "/recibidos"}
            className="group flex items-center gap-1.5 text-[14px] font-semibold text-white transition-colors hover:text-maiz-400"
          >
            {paid ? "Ver el pago" : "Confirmar la entrega"}
            <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </div>
      </div>
      <p className="absolute inset-x-6 top-full mt-3 text-[11.5px] text-white/65 [text-shadow:0_1px_8px_rgba(6,39,36,0.9)]">
        Datos de ejemplo para mostrar cómo funciona.
      </p>
    </div>
  );
}
