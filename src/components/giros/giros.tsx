"use client";

import { Link2, ShieldAlert, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { PageHeader } from "@/components/page";
import { shortHash, verifyChain, type ChainCheck } from "@/lib/cadena";
import { deliveryLabel } from "@/lib/facturas";
import { GIRO_STATE_LABEL, PAST_GIROS, giroAlerts, girosOf, rowOf, type Giro, type GiroAlert } from "@/lib/giros";
import { money, when } from "@/lib/llaves";
import { useDemo } from "@/lib/store";
import { button, card, chip, darkCard, dot, eyebrow, sectionTitle } from "@/lib/ui";

const TONE: Record<Giro["state"], "ok" | "warn" | "alert"> = {
  ordenado: "warn",
  pagado: "ok",
  retenido: "alert",
  rechazado: "alert",
};

const sum = (giros: Giro[]) => giros.reduce((total, giro) => total + giro.amount, 0);
const round = (value: number) => Math.round(value * 10) / 10;

export function Giros() {
  const demo = useDemo();
  const giros = girosOf(demo);
  const alerts = giroAlerts(demo);
  const [chain, setChain] = useState<{ result: ChainCheck; at: string } | null>(null);

  useEffect(() => {
    let alive = true;
    verifyChain(demo.ledger).then((result) => {
      if (alive) setChain({ result, at: new Date().toISOString() });
    });
    return () => {
      alive = false;
    };
  }, [demo.ledger]);

  async function verifyNow() {
    setChain({ result: await verifyChain(demo.ledger), at: new Date().toISOString() });
  }

  const stats = [
    { label: "Girado", value: money(round(sum(giros.filter((giro) => giro.state === "pagado")))), note: "con comprobante" },
    { label: "Ordenado", value: money(round(sum(giros.filter((giro) => giro.state === "ordenado")))), note: "espera el comprobante" },
    { label: "Retenido", value: money(round(sum(giros.filter((giro) => giro.state === "retenido")))), note: "lo decide una persona" },
    { label: "Bloqueados", value: String(giros.filter((giro) => giro.state === "rechazado").length), note: "intentos que no salieron" },
  ];

  return (
    <>
      <PageHeader
        kicker="Giros"
        title="Lo que sale de la caja"
        aside={
          <Link href="/asignaciones" className={button({ variant: "primary" })}>
            Ordenar un giro
          </Link>
        }
      >
        Una entrega con sus tres llaves todavía no está pagada. Se ordena el giro, se revisa otra vez justo antes (la factura
        se gira una sola vez, nunca por encima de lo asignado) y quien paga registra el comprobante. Cada paso queda sellado
        en una bitácora encadenada: si alguien cambia un registro viejo, la cadena se rompe ahí.
      </PageHeader>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <li key={stat.label} className={`${card} px-6 py-5`}>
            <p className={eyebrow}>{stat.label}</p>
            <p className="num mt-2 font-display text-[2rem] leading-none font-semibold tracking-[-0.035em]">{stat.value}</p>
            <p className="mt-2 text-[13.5px] text-niebla">{stat.note}</p>
          </li>
        ))}
      </ul>

      <section aria-labelledby="alertas-giros" className="mt-14">
        <p className={eyebrow}>Fuera de lo común</p>
        <h2 id="alertas-giros" className={`${sectionTitle} mt-2`}>
          {alerts.length === 0 ? "Ningún giro se sale de lo normal" : `${alerts.length} ${alerts.length === 1 ? "alerta" : "alertas"} en los giros`}
        </h2>
        <p className="mt-3 max-w-[70ch] text-[15px] text-niebla">
          Intentos de pagar dos veces una factura, lo girado por encima de lo facturado, plata que va a alguien distinto del
          proveedor, giros sin verificar en la DIAN, compras partidas para esquivar el tope del proveedor y montos muy por
          encima de lo que se le suele girar.
        </p>
        {alerts.length > 0 ? (
          <ul className="mt-6 grid gap-3 lg:grid-cols-2">
            {alerts.map((alert) => (
              <AlertCard key={alert.id} alert={alert} />
            ))}
          </ul>
        ) : null}
      </section>

      <section aria-labelledby="bitacora-giros" className="mt-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className={eyebrow}>Bitácora encadenada</p>
            <h2 id="bitacora-giros" className={`${sectionTitle} mt-2`}>
              Cada paso de cada giro, sellado
            </h2>
          </div>
          <button onClick={verifyNow} className={button({ variant: "secondary", size: "sm" })}>
            Verificar la bitácora
          </button>
        </div>
        <ChainStatus chain={chain} count={demo.ledger.length} />
        {demo.ledger.length === 0 ? (
          <p className={`${card} mt-4 px-6 py-10 text-center text-niebla`}>
            Todavía no hay giros en esta demo.{" "}
            <Link href="/asignaciones" className="font-medium text-bosque-700 underline underline-offset-4">
              Ordena uno en Asignaciones
            </Link>
            .
          </p>
        ) : (
          <ol className={`${card} mt-4 divide-y divide-linea overflow-hidden`}>
            {[...demo.ledger].reverse().map((event) => {
              const broken = chain && !chain.result.ok && chain.result.seq === event.seq;
              return (
                <li key={event.seq} className={`grid gap-3 px-6 py-4 md:grid-cols-[3rem_minmax(0,1fr)_auto_11rem] md:items-center ${broken ? "bg-alerta-50" : ""}`}>
                  <span className="num font-display text-[18px] font-semibold text-niebla">#{event.seq}</span>
                  <div className="min-w-0">
                    <p className="text-[14.5px] leading-snug text-tinta">{event.what}</p>
                    <p className="mt-1 text-[12.5px] text-niebla">
                      {event.who} · {when(event.at)}
                    </p>
                  </div>
                  <span className={`${chip(TONE[event.state])} whitespace-nowrap`}>
                    <span className={dot(TONE[event.state])} />
                    {GIRO_STATE_LABEL[event.state]} · {money(event.amount)}
                  </span>
                  <span className="font-mono text-[12px] leading-tight text-niebla" title={`Hash: ${event.hash}\nAnterior: ${event.prev}`}>
                    <span className={broken ? "text-alerta" : "text-tinta"}>{shortHash(event.hash)}</span>
                    <span className="mt-0.5 flex items-center gap-1">
                      <Link2 className="size-3" aria-hidden /> {shortHash(event.prev)}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section aria-labelledby="todos-giros" className="mt-14">
        <p className={eyebrow}>Giros</p>
        <h2 id="todos-giros" className={`${sectionTitle} mt-2`}>
          A quién se le giró y con qué comprobante
        </h2>
        <ul className="mt-6 space-y-3">
          {giros.map((giro) => (
            <GiroRow key={giro.id} giro={giro} label={labelOf(demo, giro)} example={PAST_GIROS.includes(giro)} />
          ))}
        </ul>
      </section>
    </>
  );
}

function labelOf(demo: ReturnType<typeof useDemo>, giro: Giro) {
  const row = rowOf(demo, giro.delivery);
  return row ? deliveryLabel(row) : giro.delivery;
}

function ChainStatus({ chain, count }: { chain: { result: ChainCheck; at: string } | null; count: number }) {
  if (!chain || count === 0) return null;
  const { result } = chain;
  return (
    <div className={`${result.ok ? darkCard : `${card} ring-alerta/40`} mt-6 flex items-start gap-4 px-6 py-5`}>
      {result.ok ? (
        <ShieldCheck className="mt-0.5 size-6 shrink-0 text-maiz-400" aria-hidden />
      ) : (
        <ShieldAlert className="mt-0.5 size-6 shrink-0 text-alerta" aria-hidden />
      )}
      <div>
        <p className={`font-display text-[18px] font-semibold tracking-[-0.02em] ${result.ok ? "text-white" : "text-alerta"}`}>
          {result.ok
            ? `La bitácora está intacta: ${result.count} ${result.count === 1 ? "registro encadenado" : "registros encadenados"}`
            : `La bitácora se rompe en el registro #${result.seq}`}
        </p>
        <p className={`mt-1 text-[14px] ${result.ok ? "text-white/65" : "text-tinta/80"}`}>
          {result.ok
            ? "Se recalcularon todos los hashes desde el primero y cada registro apunta al anterior."
            : `${result.why}. Desde ahí en adelante no se puede confiar en lo registrado.`}{" "}
          Revisada {when(chain.at)}
        </p>
      </div>
    </div>
  );
}

function AlertCard({ alert }: { alert: GiroAlert }) {
  return (
    <li className={`${card} px-6 py-5`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className={chip(alert.tone)}>
          <span className={dot(alert.tone)} />
          {alert.chip}
        </span>
        <span className="text-[13px] text-niebla">{when(alert.at)}</span>
      </div>
      <p className="mt-3 font-display text-[18px] leading-snug font-semibold tracking-[-0.02em]">{alert.headline}</p>
      <p className="mt-1.5 text-[14.5px] leading-snug text-tinta/80">{alert.detail}</p>
    </li>
  );
}

function GiroRow({ giro, label, example }: { giro: Giro; label: string; example: boolean }) {
  return (
    <li className={`${card} grid gap-3 px-6 py-4 md:grid-cols-[minmax(0,1fr)_10rem_9rem] md:items-center`}>
      <div className="min-w-0">
        <p className="font-display text-[17px] leading-snug font-semibold tracking-[-0.02em]">{label}</p>
        <p className="mt-1 text-[13.5px] text-niebla">
          A {giro.payeeName} · paga {giro.payer}
          {giro.receipt ? ` · comprobante ${giro.receipt}` : ""}
        </p>
        {giro.reason && giro.state !== "pagado" ? <p className="mt-1 text-[13.5px] text-alerta">{giro.reason}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className={chip(TONE[giro.state])}>
          <span className={dot(TONE[giro.state])} />
          {GIRO_STATE_LABEL[giro.state]}
        </span>
        {example ? <span className={chip("example")}>Ejemplo</span> : null}
      </div>
      <p className="num font-display text-[1.5rem] leading-none font-semibold tracking-[-0.03em] md:text-right">{money(giro.amount)}</p>
    </li>
  );
}
