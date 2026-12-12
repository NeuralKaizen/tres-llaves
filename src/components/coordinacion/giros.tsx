"use client";

import { Download, Link2, ShieldAlert, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Cifra } from "@/components/base/cifra";
import { Empty, PageIntro } from "@/components/base/seccion";
import { usePanel } from "@/components/shell/panel-shell";
import { EMERGENCIAS } from "@/lib/datos";
import { readDemo } from "@/lib/demo";
import { shortHash, verifyChain, type ChainCheck } from "@/lib/giros/cadena";
import { girosDe, useGiros } from "@/lib/giros/flujo";
import { nitBase, type Giro } from "@/lib/giros/revisar";
import { dateShort, money, number, when } from "@/lib/llaves";
import { paqueteOcds } from "@/lib/ocds";
import { button, chip, rows, type Tone } from "@/lib/ui";
import { vistaOf } from "@/lib/vista";

import { Capitulo } from "./partes";

const ESTADO: Record<Giro["state"], { label: string; tone: Tone }> = {
  pagado: { label: "Girado", tone: "ok" },
  retenido: { label: "Retenido", tone: "espera" },
  rechazado: { label: "No se puede girar", tone: "alerta" },
};

/** Recalcula todos los hashes de la bitácora y dice si alguien cambió un registro. */
function Verificar() {
  const { ledger } = useGiros();
  const [result, setResult] = useState<ChainCheck | null>(null);
  const run = () => setResult(verifyChain(ledger));
  return (
    <div className="flex flex-wrap items-center gap-4">
      <button type="button" onClick={run} disabled={ledger.length === 0} className={button({ variant: "secondary", size: "sm" })}>
        <ShieldCheck className="size-4" aria-hidden />
        Verificar la bitácora
      </button>
      {result ? (
        <p aria-live="polite" className={`flex items-center gap-2 text-[14.5px] ${result.ok ? "text-bosque-700" : "text-alerta"}`}>
          {result.ok ? <ShieldCheck className="size-4" aria-hidden /> : <ShieldAlert className="size-4" aria-hidden />}
          {result.ok
            ? `Intacta: los ${number(result.count)} registros cuadran con su huella`
            : `Se rompe en el registro ${result.seq}: ${result.why.toLowerCase()}`}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Descarga todo en OCDS 1.1 (src/lib/ocds), con lo que pasó en esta demo: /api/ocds solo tiene los datos de
 * ejemplo, porque lo de la demo vive en este navegador.
 */
function DescargarOcds() {
  const descargar = () => {
    const demo = readDemo();
    const base = window.location.origin;
    const paquete = paqueteOcds(
      EMERGENCIAS.map((emergencia) => vistaOf(emergencia.id, demo)),
      girosDe(demo),
      { base, publicadoEn: new Date().toISOString(), uri: `${base}/api/ocds` },
    );
    const url = URL.createObjectURL(new Blob([JSON.stringify(paquete, null, 2)], { type: "application/json" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: "tres-llaves-ocds.json" });
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <button type="button" onClick={descargar} className={button({ variant: "secondary", size: "sm" })}>
      <Download className="size-4" aria-hidden />
      Descargar en OCDS
    </button>
  );
}

export function CoordinacionGiros() {
  const { emergencia } = usePanel();
  const { giros, alertas, ledger } = useGiros(emergencia.id);
  const folios = new Set(giros.map((giro) => giro.folio));
  const mine = ledger.filter((event) => folios.has(event.giro));
  const pagados = giros.filter((giro) => giro.state === "pagado");
  const retenidos = giros.filter((giro) => giro.state === "retenido");
  const total = pagados.reduce((sum, giro) => sum + giro.amount, 0);
  const base = `/emergencias/${emergencia.id}/pagos`;

  return (
    <div>
      <PageIntro
        title="La plata que salió"
        lead="Cuando giran las tres llaves, la plataforma consulta la factura en la DIAN, revisa todo otra vez y gira al dueño de la factura. Cada giro queda sellado en una bitácora que nadie puede cambiar sin que se note."
        aside={<Cifra label="Girado en esta emergencia" value={total} note={`${number(pagados.length)} giros${retenidos.length ? `, ${number(retenidos.length)} retenidos` : ""}`} />}
      />

      <Capitulo id="alertas" tono="blanco" title="Lo que se sale de lo común" lead="Giros que salieron o se intentaron y que conviene mirar: un doble pago bloqueado, plata que fue a otro dueño, montos raros.">
        {alertas.length === 0 ? (
          <Empty title="Nada raro por ahora">Cuando un giro se salga de lo común, aparece aquí con el porqué.</Empty>
        ) : (
          <ul className={rows}>
            {alertas.map((alerta) => (
              <li key={alerta.id} className="grid gap-x-8 gap-y-2 py-5 md:grid-cols-[10rem_minmax(0,1fr)_9rem] md:items-center">
                <span>
                  <span className={chip(alerta.tone)}>{alerta.chip}</span>
                </span>
                <span className="min-w-0">
                  <span className="block text-[16px] font-semibold text-tinta">{alerta.titulo}</span>
                  <span className="block text-[14.5px] text-niebla">
                    <Link href={`${base}/${alerta.folio}`} className="text-tinta underline-offset-2 hover:underline">
                      {alerta.folio}
                    </Link>
                    {alerta.detalle ? `. ${alerta.detalle}` : ""}
                  </span>
                </span>
                <span className="num text-[15px] text-tinta md:text-right">
                  {money(alerta.amount)}
                  <span className="block text-[13px] text-niebla">{dateShort(alerta.at.slice(0, 10))}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Capitulo>

      <Capitulo
        id="bitacora-sellada"
        tono="piedra"
        title="La bitácora sellada"
        lead="Cada registro guarda la huella del anterior. Si alguien cambia un monto o un beneficiario viejo, la cadena se rompe en ese registro y cualquiera lo puede comprobar."
        action={<Verificar />}
      >
        {mine.length === 0 ? (
          <Empty title="Sellando los giros">La primera vez que abres la demo, la plataforma sella los giros que ya habían salido.</Empty>
        ) : (
          <ol className={rows}>
            {[...mine].reverse().slice(0, 12).map((event) => (
              <li key={event.seq} className="grid gap-x-6 gap-y-1 py-4 md:grid-cols-[4rem_minmax(0,1fr)_9rem_12rem] md:items-center">
                <span className="num text-[13.5px] text-niebla">#{event.seq}</span>
                <span className="min-w-0 text-[15px] text-tinta">
                  <Link href={`${base}/${event.giro}`} className="font-medium underline-offset-2 hover:underline">
                    {event.giro}
                  </Link>{" "}
                  <span className="text-niebla">· {event.what}</span>
                </span>
                <span className="num text-[14.5px] text-tinta md:text-right">{money(event.amount)}</span>
                <span className="flex items-center gap-1.5 font-mono text-[12.5px] text-niebla md:justify-end" title={`Hash ${event.hash}\nAnterior ${event.prev}`}>
                  <Link2 className="size-3.5" aria-hidden />
                  {shortHash(event.hash)}
                </span>
              </li>
            ))}
          </ol>
        )}
        {mine.length > 12 ? <p className="mt-4 text-[14px] text-niebla">Los 12 más recientes de {number(mine.length)} registros de esta emergencia; la bitácora completa tiene {number(ledger.length)}.</p> : null}
      </Capitulo>

      <Capitulo
        id="giros"
        tono="blanco"
        title="Cada giro"
        lead="A quién fue la plata, con qué factura y cómo se verificó justo antes de salir. Todo se descarga en OCDS, el estándar de datos abiertos de contratación que usa el SECOP."
        action={<DescargarOcds />}
        last
      >
        {giros.length === 0 ? (
          <Empty title="Todavía no sale plata">Los giros aparecen aquí cuando giran las tres llaves de un pago.</Empty>
        ) : (
          <ul className={rows}>
            {giros.map((giro) => {
              const endosada = nitBase(giro.payee.nit) !== nitBase(giro.provider);
              return (
                <li key={giro.entrega} className="grid gap-x-8 gap-y-2 py-5 md:grid-cols-[9rem_minmax(0,1fr)_9rem] md:items-center">
                  <span>
                    <span className={chip(ESTADO[giro.state].tone)}>{ESTADO[giro.state].label}</span>
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[15.5px] text-tinta">
                      <Link href={`${base}/${giro.folio}`} className="font-semibold underline-offset-2 hover:underline">
                        {giro.folio}
                      </Link>{" "}
                      a {giro.payee.name}
                      {endosada ? <span className="text-niebla"> (factura endosada)</span> : null}
                    </span>
                    <span className="block text-[13.5px] text-niebla">
                      {giro.state === "pagado" ? `Comprobante ${giro.comprobante}` : giro.reason}
                      {" · "}
                      {giro.verified === "dian" ? "Verificada en la DIAN" : giro.verified === "simulado" ? "DIAN simulada" : "Sin verificar en la DIAN"}
                      {" · "}
                      {when(giro.at)}
                    </span>
                  </span>
                  <span className="num text-[15.5px] font-medium text-tinta md:text-right">{money(giro.amount)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </Capitulo>
    </div>
  );
}
