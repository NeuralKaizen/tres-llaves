"use client";

import { ArrowDown, ArrowRight, CircleAlert, MessageSquareText, PackageCheck, RotateCcw } from "lucide-react";
import { useId, useRef, useState, type FormEvent, type RefObject } from "react";

import { KeyTrack } from "@/components/keys";
import { KEYS, findRow, money, phaseOf } from "@/lib/llaves";
import { findByCode, juntaOf, providerName } from "@/lib/recibidos";
import { keysOf, setKey, useDemo } from "@/lib/store";
import { button, fieldBox } from "@/lib/ui";

type Outcome = "confirmed" | "incomplete" | "already" | "review";
type Result = { id: string; outcome: Outcome; count?: number };
type Errors = { code?: string; what?: string; qty?: string; unknown?: string };

const label = "block text-[13.5px] font-medium text-white/85";
/** La etiqueta de ejemplo, en su versión para fondo oscuro. */
const exampleChip =
  "inline-flex items-center rounded-full bg-maiz-400/15 px-2.5 py-1 text-[12.5px] font-medium text-maiz-400 ring-1 ring-inset ring-maiz-400/30";
const errorText = "mt-1.5 flex items-start gap-1.5 text-[13px] leading-snug text-[#ffb4a9]";

/** Tarjeta de vidrio sobre la foto: la junta escribe el código y lo que llegó, y la tercera llave gira. */
export function ConfirmForm() {
  const demo = useDemo();
  const ids = useId();
  const [code, setCode] = useState("");
  const [what, setWhat] = useState("");
  const [qty, setQty] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [result, setResult] = useState<Result | null>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const whatRef = useRef<HTMLTextAreaElement>(null);
  const qtyRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLHeadingElement>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = code.trim();
    const next: Errors = {};
    if (!/^\d{4}$/.test(clean)) next.code = "El código tiene 4 números.";
    if (!what.trim()) next.what = "Cuenta en pocas palabras qué llegó.";
    if (qty && !/^\d+$/.test(qty.trim())) next.qty = "Escribe solo números.";
    if (!next.code && !next.what && !next.qty) {
      const found = findByCode(clean);
      if (!found) next.unknown = clean;
    }
    setErrors(next);
    if (next.code || next.unknown) return codeRef.current?.focus();
    if (next.what) return whatRef.current?.focus();
    if (next.qty) return qtyRef.current?.focus();

    const row = findByCode(clean)!;
    const { delivery, assignment } = row;
    const current = keysOf(delivery, demo).recibido.state;
    const junta = juntaOf(row);
    const quote = { text: `«${what.trim()}»`, source: "Lo que escribió la junta" };
    const count = qty.trim() ? Number(qty) : null;

    if (current === "girada") setResult({ id: delivery.id, outcome: "already" });
    else if (current === "frenada") setResult({ id: delivery.id, outcome: "review" });
    else if (count === null || count >= delivery.qty) {
      setResult({ id: delivery.id, outcome: "confirmed" });
      // Se deja ver la llave en espera un instante para que se note cuando gira.
      window.setTimeout(() => {
        setKey(
          delivery.id,
          "recibido",
          {
            state: "girada",
            checks: [
              { text: `${junta} confirmó ${delivery.qty} ${assignment.unit}`, source: "Constancia de recibido", state: "girada" },
              { ...quote, state: "girada" },
            ],
          },
          { who: junta, what: `Confirmó ${delivery.qty} ${assignment.unit} de la entrega ${delivery.n}` },
        );
      }, 650);
    } else {
      setResult({ id: delivery.id, outcome: "incomplete", count });
      window.setTimeout(() => {
        setKey(
          delivery.id,
          "recibido",
          {
            state: "frenada",
            checks: [
              { text: `Llegaron ${count} de ${delivery.qty} ${assignment.unit}`, source: "Constancia de recibido", state: "frenada" },
              { ...quote, state: "frenada" },
            ],
          },
          {
            who: junta,
            what: `Reportó ${count} de ${delivery.qty} ${assignment.unit} en la entrega ${delivery.n}: el pago quedó congelado`,
          },
        );
      }, 650);
    }
    window.requestAnimationFrame(() => resultRef.current?.focus());
  }

  function startOver(restore: boolean) {
    if (restore && result) {
      const row = findRow(result.id);
      if (row) setKey(row.delivery.id, "recibido", row.delivery.keys.recibido);
    }
    setResult(null);
    setCode("");
    setWhat("");
    setQty("");
    setErrors({});
    window.requestAnimationFrame(() => codeRef.current?.focus());
  }

  const row = result ? findRow(result.id) : undefined;

  return (
    <aside
      aria-label="Confirmar una entrega"
      className="relative rounded-[28px] bg-bosque-950/50 p-5 text-white ring-1 ring-white/15 backdrop-blur-[18px] backdrop-saturate-[1.2] sm:p-6"
    >
      <p className="flex items-center justify-between gap-3 text-[11px] font-semibold tracking-[0.14em] text-white/60 uppercase">
        <span className="flex items-center gap-2">
          <PackageCheck className="size-3.5 text-maiz-400" aria-hidden />
          Constancia de recibido
        </span>
        <span className="hidden font-medium tracking-normal normal-case sm:inline">Toma un minuto</span>
      </p>

      <div>
        {result && row ? (
          <Outcome
            result={result}
            row={row}
            headingRef={resultRef}
            onAnother={() => startOver(false)}
            onRetry={() => startOver(true)}
            keys={keysOf(row.delivery, demo)}
          />
        ) : null}
      </div>

      {!result ? (
        <form onSubmit={submit} noValidate className="mt-5 space-y-4">
          <div>
            <label htmlFor={`${ids}-code`} className={label}>
              Código de la entrega
            </label>
            <input
              ref={codeRef}
              id={`${ids}-code`}
              name="code"
              value={code}
              onChange={(event) => {
                setCode(event.target.value.replace(/\D/g, "").slice(0, 4));
                if (errors.code || errors.unknown) setErrors({ ...errors, code: undefined, unknown: undefined });
              }}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={4}
              placeholder="0000"
              aria-invalid={Boolean(errors.code || errors.unknown)}
              aria-describedby={`${ids}-code-help`}
              className={`${fieldBox} num h-12 text-[19px] font-semibold tracking-[0.32em] placeholder:tracking-[0.32em]`}
            />
            <div id={`${ids}-code-help`}>
              {errors.code ? (
                <p className={errorText}>
                  <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
                  {errors.code}
                </p>
              ) : errors.unknown ? (
                <div role="alert" className="mt-2.5 rounded-2xl bg-alerta/15 p-3.5 text-[13.5px] leading-snug ring-1 ring-inset ring-[#ffb4a9]/30">
                  <p className="flex items-start gap-1.5 font-semibold text-white">
                    <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-[#ffb4a9]" aria-hidden />
                    No hay ninguna entrega con el código {errors.unknown}
                  </p>
                  <p className="mt-1 text-white/75">
                    Revisa el mensaje de texto o de WhatsApp que le llegó a la junta: son 4 números y cada entrega tiene el suyo.
                  </p>
                </div>
              ) : (
                <p className="mt-1.5 text-[12.5px] text-white/55">Le llega a la junta por SMS o WhatsApp con cada entrega.</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor={`${ids}-what`} className={label}>
              ¿Qué recibiste?
            </label>
            <textarea
              ref={whatRef}
              id={`${ids}-what`}
              name="what"
              rows={2}
              value={what}
              onChange={(event) => {
                setWhat(event.target.value);
                if (errors.what) setErrors({ ...errors, what: undefined });
              }}
              placeholder="Llegaron 500 kits de agua"
              aria-invalid={Boolean(errors.what)}
              aria-describedby={errors.what ? `${ids}-what-error` : undefined}
              className={`${fieldBox} block resize-none py-3 leading-snug`}
            />
            {errors.what ? (
              <p id={`${ids}-what-error`} className={errorText}>
                <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
                {errors.what}
              </p>
            ) : null}
          </div>

          <div className="flex items-start gap-3">
            <div className="w-28 shrink-0">
              <label htmlFor={`${ids}-qty`} className={label}>
                ¿Cuántos?
              </label>
              <input
                ref={qtyRef}
                id={`${ids}-qty`}
                name="qty"
                value={qty}
                onChange={(event) => {
                  setQty(event.target.value.replace(/[^\d]/g, "").slice(0, 6));
                  if (errors.qty) setErrors({ ...errors, qty: undefined });
                }}
                inputMode="numeric"
                placeholder="500"
                aria-invalid={Boolean(errors.qty)}
                aria-describedby={`${ids}-qty-help`}
                className={`${fieldBox} num mt-1.5 h-12`}
              />
            </div>
            <p id={`${ids}-qty-help`} className="pt-[2.05rem] text-[12.5px] leading-snug text-white/55">
              {errors.qty ? <span className="text-[#ffb4a9]">{errors.qty} </span> : null}
              Opcional. Si llegó menos de lo pedido, escribe cuántos.
            </p>
          </div>

          <button type="submit" className={`${button({ variant: "accent", size: "lg" })} w-full`}>
            Confirmar entrega
            <ArrowRight className="size-4 transition-transform duration-500 ease-salida group-hover:translate-x-0.5" aria-hidden />
          </button>

          <p className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[13px] text-white/70">
            <span className={exampleChip}>Ejemplo</span>
            <span>
              En este prototipo, prueba con el código{" "}
              <button
                type="button"
                onClick={() => {
                  setCode("4821");
                  setErrors({});
                  whatRef.current?.focus();
                }}
                className="num rounded-md font-semibold text-maiz-400 underline decoration-maiz-400/40 underline-offset-[3px] hover:decoration-maiz-400"
              >
                4821
              </button>
            </span>
          </p>
        </form>
      ) : null}

      <p className="mt-5 flex gap-2.5 border-t border-white/12 pt-4 text-[13px] leading-snug text-white/70">
        <MessageSquareText className="mt-0.5 size-4 shrink-0 text-maiz-400" aria-hidden />
        <span>
          <span className="font-semibold text-white">¿Sin internet?</span> Responde el SMS con la palabra LLAVE, el código y lo que
          recibiste.
          <span className="mt-1 block text-[12.5px] text-white/50">Por ejemplo: LLAVE 4821 llegaron 500 kits</span>
        </span>
      </p>
    </aside>
  );
}

function Outcome({
  result,
  row,
  keys,
  headingRef,
  onAnother,
  onRetry,
}: {
  result: Result;
  row: NonNullable<ReturnType<typeof findRow>>;
  keys: ReturnType<typeof keysOf>;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onAnother: () => void;
  onRetry: () => void;
}) {
  const { delivery, assignment } = row;
  const paid = phaseOf(keys) === "pagada";
  const missing = KEYS.filter((key) => key.id !== "recibido" && keys[key.id].state !== "girada").map((key) => key.name.toLowerCase());
  const turned = keys.recibido.state === "girada";
  const stopped = keys.recibido.state === "frenada";

  const title = {
    confirmed: turned ? "Giró la llave del recibido" : "Confirmando tu entrega…",
    incomplete: stopped ? `Entrega incompleta: ${result.count} de ${delivery.qty}` : "Registrando lo que llegó…",
    already: "Esta entrega ya se confirmó",
    review: "Esta entrega ya está en revisión",
  }[result.outcome];

  return (
    <div className="animate-aparece mt-5">
      <p className="text-[13px] text-white/60">
        Entrega {delivery.n} · {assignment.title}
      </p>
      <h2
        ref={headingRef}
        tabIndex={-1}
        aria-live="polite"
        className="mt-1 font-display text-[1.6rem] leading-[1.08] font-semibold tracking-[-0.03em] text-white outline-none"
      >
        {title}
      </h2>

      <div className="mt-5 rounded-[22px] bg-bosque-950/40 px-4 pt-4 pb-3.5 ring-1 ring-white/10">
        <KeyTrack keys={keys} dark />
      </div>

      <div aria-live="polite" className="mt-5 text-[14.5px] leading-relaxed text-white/80">
        {result.outcome === "confirmed" && turned ? (
          paid ? (
            <div className="animate-aparece">
              <p className="font-display text-[1.35rem] leading-snug font-semibold tracking-[-0.02em] text-white">
                Se giraron <span className="num text-maiz-400">{money(delivery.amount)}</span> a {providerName(row)}
              </p>
              <p className="mt-2">Gracias. Las tres llaves giraron y tu constancia quedó registrada.</p>
            </div>
          ) : (
            <p>
              Tu constancia quedó registrada. El pago de {money(delivery.amount)} sale cuando{" "}
              {missing.length > 1 ? "giren las llaves" : "gire la llave"} {missing.join(" y ")}.
            </p>
          )
        ) : null}
        {result.outcome === "incomplete" && stopped ? (
          <p className="animate-aparece">
            Una persona de la coordinación lo revisa con el proveedor. Mientras tanto, el pago de{" "}
            <span className="num font-semibold text-white">{money(delivery.amount)}</span> queda congelado. No tienes que hacer
            nada más.
          </p>
        ) : null}
        {result.outcome === "already" ? <p>La junta ya dio el recibido de esta entrega y el pago siguió su curso.</p> : null}
        {result.outcome === "review" ? (
          <p>Ya se reportó que llegó incompleta. Una persona lo revisa y el pago sigue congelado.</p>
        ) : null}
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <a href="#donde-fue" className={button({ variant: "light", size: "sm" })}>
          Ver las entregas de {assignment.municipality}
          <ArrowDown className="size-4 transition-transform duration-500 ease-salida group-hover:translate-y-0.5" aria-hidden />
        </a>
        <button type="button" onClick={onAnother} className={button({ variant: "outlineLight", size: "sm" })}>
          Confirmar otra
        </button>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 inline-flex items-center gap-1.5 rounded-full text-[13px] text-white/60 transition-colors hover:text-white"
      >
        <RotateCcw className="size-3.5" aria-hidden />
        Deshacer para probar otra vez
      </button>
    </div>
  );
}
