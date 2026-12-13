"use client";

import { ArrowUpRight, Check, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useId, useState, type FormEvent } from "react";

import { KeyRow } from "@/components/base/llaves";
import { reasonOf } from "@/components/emergencia/pago-frenado";
import { consecuencia, resultado } from "@/lib/coordinacion";
import { useDemo } from "@/lib/demo";
import { decidir } from "@/lib/flujos";
import { dateShort, money } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";
import { button, card, fieldLabel } from "@/lib/ui";
import type { Pago } from "@/lib/vista";

import { area, Avisos, type Hecho } from "./partes";

type Outcome = "liberado" | "rechazado";

const ASK: Record<Outcome, { label: string; placeholder: string; submit: string }> = {
  liberado: { label: "¿Por qué lo liberas?", placeholder: "Qué revisaste y por qué se puede pagar", submit: "Liberar el pago" },
  rechazado: { label: "¿Por qué lo rechazas?", placeholder: "Qué encontraste y por qué no se paga", submit: "Rechazar el pago" },
};

const vendor = (pago: Pago) => (pago.provider?.name ?? "un proveedor sin inscribir").replace(/\.$/, "");

/**
 * La mesa de decisión: un pago frenado a la vez, grande, con lo que lo frenó y sus dos salidas. Arriba, la fila
 * de los que esperan. Cuando decides uno, sale de la mesa, queda el aviso de lo que pasó y entra el siguiente.
 * Va sobre un capítulo oscuro.
 */
export function Mesa({
  pagos,
  who,
  avisos,
  onDone,
  onClose,
}: {
  pagos: Pago[];
  who: string;
  avisos: Hecho[];
  onDone: (hecho: Omit<Hecho, "id">) => void;
  onClose: (id: string) => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const reduce = useReducedMotion();
  const current = pagos.find((pago) => pago.entrega.id === picked) ?? pagos[0];
  const index = current ? pagos.indexOf(current) : -1;

  return (
    <div>
      <Avisos dark items={avisos} onClose={onClose} />

      {current ? (
        <>
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Pagos que esperan tu decisión">
            {pagos.map((pago) => {
              const active = pago === current;
              return (
                <button
                  key={pago.entrega.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setPicked(pago.entrega.id)}
                  className={`inline-flex h-11 items-center gap-3 rounded-full px-4 text-[14px] font-medium transition-colors ${
                    active ? "bg-white text-tinta" : "text-white/75 ring-1 ring-white/20 ring-inset hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span className="size-2 rounded-full bg-alerta" aria-hidden />
                  <span className="num">{pago.entrega.folio}</span>
                  <span className={`num font-semibold ${active ? "text-tinta" : "text-white"}`}>{money(pago.entrega.amount)}</span>
                </button>
              );
            })}
            <span className="ml-2 text-[14px] text-white/50">
              {index + 1} de {pagos.length}
            </span>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={current.entrega.id}
              role="tabpanel"
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: 48 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: -48 }}
              transition={{ duration: 0.5, ease: easeSalida }}
              className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,29rem)] lg:gap-16"
            >
              <EnLaMesa pago={current} />
              <Papeleta pago={current} who={who} onDone={onDone} />
            </motion.div>
          </AnimatePresence>
        </>
      ) : (
        <p className="flex items-center gap-3 text-[18px] text-white">
          <span className="grid size-8 place-items-center rounded-full bg-bosque-600" aria-hidden>
            <Check className="size-4" strokeWidth={2.6} />
          </span>
          Ya no queda ningún pago frenado por decidir.
        </p>
      )}
    </div>
  );
}

/** El pago sobre la mesa: cuánto, qué es, entre quiénes y qué lo frenó. */
function EnLaMesa({ pago }: { pago: Pago }) {
  const reason = reasonOf(pago);
  const descargo = useDemo().descargos[pago.entrega.id];
  return (
    <div className="min-w-0">
      <p className="num text-[14px] font-medium text-white/55">{pago.entrega.folio}</p>
      <p className="mt-3 num font-display text-[clamp(4rem,7.4vw,6.8rem)] leading-[0.9] font-semibold tracking-[-0.05em] text-white">
        {money(pago.entrega.amount)}
      </p>
      <p className="mt-5 text-[20px] font-semibold text-white">
        {pago.asignacion.title}
        <span className="font-normal text-white/60">, entrega {pago.entrega.n}</span>
      </p>
      <p className="mt-1.5 text-[16px] text-white/60">
        Compra {pago.buyer}. Vende {vendor(pago)}.
      </p>
      {reason ? (
        <div className="mt-10 max-w-[40rem] border-l-2 border-alerta pl-6">
          <p className="text-[14px] font-semibold text-[#ffb4aa]">Frenó la llave de {reason.key}</p>
          <p className="mt-2 text-[clamp(1.3rem,1.9vw,1.6rem)] leading-snug text-white">{reason.text}</p>
          {reason.source ? <p className="mt-2 text-[14px] text-white/50">{reason.source}</p> : null}
        </div>
      ) : null}
      <div className="mt-8 max-w-[40rem] border-l-2 border-white/25 pl-6">
        <p className="text-[14px] font-semibold text-white/70">Lo que explica el proveedor</p>
        {descargo ? (
          <>
            <p className="mt-2 text-[17px] leading-snug text-white">«{descargo.texto}»</p>
            <p className="mt-2 text-[14px] text-white/50">
              {descargo.por}, el {dateShort(descargo.at.slice(0, 10))}. No se puede editar.
            </p>
          </>
        ) : (
          <p className="mt-2 text-[15.5px] leading-snug text-white/55">Todavía no ha dejado una explicación. Puede hacerlo una vez desde su panel; decides con o sin ella.</p>
        )}
      </div>
      <Link
        href={`/emergencias/${pago.emergencia}/pagos/${pago.entrega.folio}`}
        className="mt-10 inline-flex items-center gap-1.5 text-[15px] font-medium text-white/70 underline decoration-white/25 underline-offset-4 transition-colors hover:text-white hover:decoration-white"
      >
        Ver el viaje completo del pago
        <ArrowUpRight className="size-4" aria-hidden />
      </Link>
    </div>
  );
}

/**
 * La papeleta de la decisión: las tres llaves, qué pasa con cada salida y la nota corta que pide cualquiera de
 * las dos. La nota queda en la bitácora con tu nombre.
 */
function Papeleta({ pago, who, onDone }: { pago: Pago; who: string; onDone: (hecho: Omit<Hecho, "id">) => void }) {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [note, setNote] = useState("");
  const reduce = useReducedMotion();
  const noteId = useId();
  const ready = note.trim().length >= 4;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!outcome || !ready) return;
    // El mensaje se arma antes de decidir: después las llaves ya cambiaron.
    const text = resultado(pago, outcome);
    decidir(pago, outcome, note.trim(), who);
    onDone({ tone: outcome === "liberado" ? "ok" : "neutral", text, href: `/emergencias/${pago.emergencia}/pagos/${pago.entrega.folio}`, hrefLabel: "Ver el pago" });
  };

  return (
    <div className={`${card} self-start p-7 text-tinta md:p-8`}>
      <KeyRow keys={pago.keys} />
      <AnimatePresence mode="wait" initial={false}>
        {outcome ? (
          <motion.form
            key="nota"
            onSubmit={submit}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: easeSalida }}
            className="mt-7 border-t border-linea pt-6"
          >
            <label htmlFor={noteId} className={fieldLabel}>
              {ASK[outcome].label}
            </label>
            <textarea
              id={noteId}
              autoFocus
              required
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={ASK[outcome].placeholder}
              className={area}
            />
            <p className="mt-2.5 text-[14px] leading-snug text-niebla">{consecuencia(pago, outcome)} La nota queda en la bitácora.</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="submit" disabled={!ready} className={button({ variant: outcome === "liberado" ? "go" : "danger" })}>
                {ASK[outcome].submit}
              </button>
              <button
                type="button"
                onClick={() => {
                  setOutcome(null);
                  setNote("");
                }}
                className={button({ variant: "ghost" })}
              >
                Cancelar
              </button>
            </div>
          </motion.form>
        ) : (
          <motion.div key="salidas" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
            <dl className="mt-7 space-y-4 border-t border-linea pt-6 text-[15px] leading-snug">
              <div>
                <dt className="font-semibold text-tinta">Si lo liberas</dt>
                <dd className="mt-0.5 text-niebla">{consecuencia(pago, "liberado")}</dd>
              </div>
              <div>
                <dt className="font-semibold text-tinta">Si lo rechazas</dt>
                <dd className="mt-0.5 text-niebla">{consecuencia(pago, "rechazado")}</dd>
              </div>
            </dl>
            <div className="mt-7 flex flex-wrap gap-3">
              <button type="button" onClick={() => setOutcome("liberado")} className={button({ variant: "go" })}>
                <Check className="size-4" strokeWidth={2.6} aria-hidden />
                Liberar el pago
              </button>
              <button type="button" onClick={() => setOutcome("rechazado")} className={button({ variant: "danger" })}>
                <X className="size-4" strokeWidth={2.6} aria-hidden />
                Rechazar
              </button>
            </div>
            <p className="mt-4 text-[13.5px] text-niebla">La plata sigue en la caja hasta que decidas.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
