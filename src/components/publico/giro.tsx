"use client";

import { Link2, ShieldAlert, ShieldCheck } from "lucide-react";
import { useState } from "react";

import { shortHash, verifyChain, type ChainCheck } from "@/lib/giros/cadena";
import { useGiros } from "@/lib/giros/flujo";
import { nitBase } from "@/lib/giros/revisar";
import { dateLong, money, number } from "@/lib/llaves";
import { button, chip } from "@/lib/ui";
import type { Pago } from "@/lib/vista";

import { Capitulo, Dato } from "./partes";

/**
 * El giro de un pago en la página pública: a quién fue la plata, con qué comprobante y su sello en la bitácora.
 * Cualquiera puede recalcular la cadena desde aquí: no hace falta confiar en la plataforma.
 */
export function GiroPublico({ pago }: { pago: Pago }) {
  const { giros, ledger } = useGiros(pago.emergencia);
  const [check, setCheck] = useState<ChainCheck | null>(null);
  const giro = giros.find((item) => item.entrega === pago.entrega.id);
  const sello = [...ledger].reverse().find((event) => event.giro === pago.entrega.folio);

  if (!giro) return null;
  const endosada = nitBase(giro.payee.nit) !== nitBase(giro.provider);

  return (
    <Capitulo
      id="giro"
      tone="papel"
      title={giro.state === "pagado" ? "A quién fue la plata" : "Por qué no ha salido la plata"}
      lead={
        giro.state === "pagado"
          ? "Justo antes de girar, la plataforma volvió a consultar la factura en la DIAN: si se vendió o se endosó, la plata va a su dueño de hoy."
          : "Las tres llaves giraron, pero la revisión de antes de girar encontró algo. La plata sigue en la caja hasta que decida una persona."
      }
    >
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <span className={chip(giro.state === "pagado" ? "ok" : giro.state === "retenido" ? "espera" : "alerta")}>
            {giro.state === "pagado" ? "Girado" : giro.state === "retenido" ? "Giro retenido" : "No se puede girar"}
          </span>
          <p className="num mt-5 font-display text-[44px] leading-none font-semibold tracking-[-0.045em] text-tinta">{money(giro.amount)}</p>
          <dl className="mt-7 grid grid-cols-2 gap-x-8 gap-y-5">
            <Dato label={giro.state === "pagado" ? "Lo recibió" : "Lo recibiría"}>
              {giro.payee.name}
              {endosada ? <span className="block text-[13.5px] font-normal text-niebla">Le compró la factura a {pago.provider?.name ?? "el proveedor"}</span> : null}
            </Dato>
            <Dato label="Factura">{pago.entrega.invoice?.number ?? "Sin factura"}</Dato>
            {giro.state === "pagado" ? (
              <>
                <Dato label="Comprobante de la fiduciaria">{giro.comprobante}</Dato>
                <Dato label="Fecha">{dateLong(pago.entrega.paid ?? giro.at.slice(0, 10))}</Dato>
              </>
            ) : (
              <Dato label="Lo que encontró" className="col-span-2">
                {giro.reason}
              </Dato>
            )}
            <Dato label="La factura en la DIAN" className="col-span-2">
              {giro.verified === "dian" ? "Consultada vía Croma justo antes de girar" : giro.verified === "simulado" ? "Consulta simulada en esta demo" : "No se pudo consultar: queda para revisar"}
            </Dato>
          </dl>
        </div>

        <div className="rounded-[24px] bg-white p-7">
          <p className="flex items-center gap-2 text-[14px] font-medium text-niebla">
            <Link2 className="size-4" aria-hidden />
            Su sello en la bitácora
          </p>
          {sello ? (
            <>
              <p className="mt-3 font-mono text-[13px] leading-relaxed break-all text-tinta">{sello.hash}</p>
              <p className="mt-3 text-[14px] text-niebla">
                Registro {number(sello.seq)} de {number(ledger.length)}. Su huella incluye la del registro anterior ({shortHash(sello.prev)}), así que cambiar
                cualquier giro viejo rompe la cadena.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-4">
                <button type="button" onClick={() => setCheck(verifyChain(ledger))} className={button({ variant: "secondary", size: "sm" })}>
                  <ShieldCheck className="size-4" aria-hidden />
                  Comprobar la cadena
                </button>
                {check ? (
                  <p aria-live="polite" className={`flex items-center gap-2 text-[14px] ${check.ok ? "text-bosque-700" : "text-alerta"}`}>
                    {check.ok ? <ShieldCheck className="size-4" aria-hidden /> : <ShieldAlert className="size-4" aria-hidden />}
                    {check.ok ? `Intacta: ${number(check.count)} registros cuadran` : `Rota en el registro ${check.seq}`}
                  </p>
                ) : null}
              </div>
            </>
          ) : (
            <p className="mt-3 text-[14.5px] text-niebla">Sellando…</p>
          )}
        </div>
      </div>
    </Capitulo>
  );
}
