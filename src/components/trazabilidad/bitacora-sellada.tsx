"use client";

import { Check, Link2, ShieldAlert, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { shortHash, verifyChain, type ChainCheck, type GiroEvent } from "@/lib/giros/cadena";
import { useGiros } from "@/lib/giros/flujo";
import { money, number, when } from "@/lib/llaves";
import { button, chip, container, lead, sectionTitle, type Tone } from "@/lib/ui";

/** Cuántos registros de la cola de la cadena se ven. */
const VISTOS = 7;
/** Lo que tarda la revisión en pasar de un registro al siguiente. */
const PASO_MS = 170;
/** El registro de la cola que se cambia en la prueba: el tercero desde el final. */
const ATRAS = 3;
/** Lo que se le suma al monto en la prueba, en millones: siempre cambia, aunque el monto sea cero. */
const ALTERADO = 100;

const ESTADO: Record<GiroEvent["state"], { label: string; tone: Tone }> = {
  pagado: { label: "Girado", tone: "ok" },
  retenido: { label: "Retenido", tone: "espera" },
  rechazado: { label: "No sale", tone: "alerta" },
};

/**
 * La bitácora sellada de los giros: cada registro guarda la huella del anterior. Comprobarla recalcula la cadena
 * entera en el navegador; cambiar un monto viejo (solo en esta página) muestra dónde se rompe.
 */
export function BitacoraSellada() {
  const { giros, ledger } = useGiros();
  const [cambiado, setCambiado] = useState(false);
  const [resultado, setResultado] = useState<ChainCheck | null>(null);
  // Cuántos registros visibles ya pasó la revisión. null: no se está revisando.
  const [revisados, setRevisados] = useState<number | null>(null);

  // Si entra un giro nuevo (otra pestaña), la revisión anterior ya no corresponde a la cadena que se ve
  const [largo, setLargo] = useState(ledger.length);
  if (largo !== ledger.length) {
    setLargo(ledger.length);
    setResultado(null);
    setRevisados(null);
  }

  const porFolio = useMemo(() => new Map(giros.map((giro) => [giro.folio, giro])), [giros]);
  const objetivo = ledger.length - ATRAS;

  // La copia de la cadena que se revisa: con el monto cambiado si se pidió. La bitácora de verdad no se toca.
  const cadena = useMemo(
    () => (cambiado && ledger[objetivo] ? ledger.map((event, index) => (index === objetivo ? { ...event, amount: event.amount + ALTERADO } : event)) : ledger),
    [cambiado, ledger, objetivo],
  );
  const cola = cadena.slice(-VISTOS);
  const primero = cadena.length - cola.length;

  const rompe = resultado && !resultado.ok ? resultado.seq : null;
  const hasta = rompe ? rompe - 1 - primero : cola.length - 1;

  // La revisión pasa por los registros visibles uno a uno y se detiene donde se rompe
  useEffect(() => {
    if (revisados === null || !resultado) return;
    if (revisados > hasta) return;
    const timer = window.setTimeout(() => setRevisados(revisados + 1), PASO_MS);
    return () => window.clearTimeout(timer);
  }, [revisados, resultado, hasta]);

  const terminado = revisados !== null && revisados > hasta;

  const comprobar = () => {
    setResultado(verifyChain(cadena));
    setRevisados(0);
  };
  const alternar = () => {
    setCambiado(!cambiado);
    setResultado(null);
    setRevisados(null);
  };

  return (
    <section id="bitacora-sellada" aria-labelledby="bitacora-titulo" className="bg-white">
      <div className={`${container} grid gap-14 py-24 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-20 lg:py-28`}>
        <div>
          <h2 id="bitacora-titulo" className={sectionTitle}>
            La bitácora sellada
          </h2>
          <p className={`mt-3 max-w-[40rem] ${lead}`}>
            Cada giro queda en un registro que guarda la huella del anterior. Si alguien cambia un monto viejo, la cadena se rompe justo ahí y cualquiera lo puede ver.
          </p>

          {ledger.length === 0 ? (
            <p className="mt-12 text-[15px] text-niebla">Cargando la bitácora de los giros…</p>
          ) : (
            <ol className="mt-12" aria-label={`Los últimos ${cola.length} de ${number(cadena.length)} registros`}>
              {cola.map((event, index) => {
                const giro = porFolio.get(event.giro);
                const estado = ESTADO[event.state];
                const revisado = revisados !== null && index < revisados;
                const roto = revisado && rompe === event.seq;
                const tocado = cambiado && primero + index === objetivo;
                return (
                  <li key={event.seq} className="relative grid grid-cols-[2.75rem_minmax(0,1fr)] gap-4 pb-6 last:pb-0">
                    {index < cola.length - 1 ? (
                      <span aria-hidden className={`absolute top-11 bottom-0 left-[1.35rem] w-px ${roto ? "bg-alerta" : "bg-linea"}`} />
                    ) : null}
                    <span
                      aria-hidden
                      className={`relative grid size-11 place-items-center rounded-full text-[13px] font-semibold transition-colors duration-200 ${
                        roto ? "bg-alerta text-white" : revisado ? "bg-bosque-700 text-white" : "bg-piedra text-tinta"
                      }`}
                    >
                      {roto ? <X className="size-4" /> : revisado ? <Check className="size-4" /> : <span className="num">{event.seq}</span>}
                    </span>
                    <div className={`rounded-[20px] px-5 py-4 transition-colors duration-200 ${roto ? "bg-alerta/8 ring-1 ring-alerta/30" : "bg-piedra/60"}`}>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                        <span className="text-[13px] text-niebla">Registro {event.seq}</span>
                        {giro ? (
                          <Link href={`/emergencias/${giro.emergencia}/pagos/${event.giro}`} className="font-display text-[17px] font-semibold tracking-[-0.02em] text-tinta underline-offset-4 hover:underline">
                            {event.giro}
                          </Link>
                        ) : (
                          <span className="font-display text-[17px] font-semibold tracking-[-0.02em] text-tinta">{event.giro}</span>
                        )}
                        <span className={chip(estado.tone)}>{estado.label}</span>
                        <span className={`num ml-auto text-[16px] font-semibold ${tocado ? "text-alerta" : "text-tinta"}`}>{money(event.amount)}</span>
                      </div>
                      <p className="mt-1.5 text-[14px] text-niebla">
                        {giro?.payee.name ?? `NIT ${event.payee}`}, {when(event.at)}
                        {tocado ? <span className="text-alerta">. Monto cambiado en esta página: era {money(event.amount - ALTERADO)}</span> : null}
                      </p>
                      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[12px] text-niebla">
                        <span className="inline-flex items-center gap-1.5" title={event.hash}>
                          <Link2 className="size-3.5" aria-hidden />
                          Huella {shortHash(event.hash)}
                        </span>
                        <span title={event.prev}>Anterior {shortHash(event.prev)}</span>
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <p className="text-[16px] leading-relaxed text-tinta">
            La revisión recalcula la huella de los {number(cadena.length)} registros, desde el primero, y compara cada una con la que quedó guardada.
          </p>
          <div className="mt-6 flex flex-col items-start gap-3">
            <button type="button" onClick={comprobar} disabled={ledger.length === 0} className={button()}>
              <ShieldCheck className="size-4" aria-hidden />
              Comprobar la cadena
            </button>
            <button type="button" onClick={alternar} disabled={ledger.length < ATRAS} className={button({ variant: "secondary" })}>
              {cambiado ? "Deshacer el cambio" : "Cambiar un monto viejo"}
            </button>
          </div>
          <p aria-live="polite" className="mt-6 min-h-[4.5rem] text-[15px] leading-relaxed">
            {resultado && terminado ? (
              resultado.ok ? (
                <span className="flex gap-2 text-bosque-700">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
                  La cadena está entera: los {number(resultado.count)} registros cuadran con su huella.
                </span>
              ) : (
                <span className="flex gap-2 text-alerta">
                  <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  Se rompe en el registro {resultado.seq}: {resultado.why.toLowerCase()}.
                </span>
              )
            ) : cambiado ? (
              <span className="text-niebla">El cambio vive solo en esta página: la bitácora de verdad sigue igual. Compruébala para ver dónde se rompe.</span>
            ) : null}
          </p>
        </aside>
      </div>
    </section>
  );
}
