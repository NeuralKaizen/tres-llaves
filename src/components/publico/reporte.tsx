"use client";

import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";

import { record } from "@/lib/demo";
import { number } from "@/lib/llaves";
import { button, card, field, fieldLabel, pill } from "@/lib/ui";
import type { Pago } from "@/lib/vista";

const MOTIVOS = [
  { id: "no-llego", label: "No llegó", text: "no llegó" },
  { id: "incompleto", label: "Llegó incompleto", text: "llegó incompleto" },
  { id: "mal-estado", label: "Llegó en mal estado", text: "llegó en mal estado" },
  { id: "otro", label: "Otra cosa", text: "pasó otra cosa" },
] as const;

type Motivo = (typeof MOTIVOS)[number]["id"];

/**
 * Cualquier persona del municipio cuenta que una entrega no llegó o llegó incompleta. No cambia las llaves
 * (eso lo hace la junta con su código): deja la línea en la bitácora para que coordinación la vea.
 */
export function ReporteEntrega({ pago }: { pago: Pago }) {
  const municipio = pago.municipio?.name ?? "la comunidad";
  const unit = pago.asignacion.unit;
  const [motivo, setMotivo] = useState<Motivo>("incompleto");
  const [qty, setQty] = useState("");
  const [detalle, setDetalle] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  const askQty = motivo !== "no-llego";

  function submit(event: FormEvent) {
    event.preventDefault();
    const clean = qty.replace(/\D/g, "");
    const arrived = motivo === "no-llego" ? 0 : clean ? Number(clean) : null;
    if (motivo === "incompleto" && arrived === null) return setError(`Escribe cuántos ${unit} llegaron.`);
    if (motivo === "incompleto" && arrived !== null && arrived >= pago.entrega.qty)
      return setError(`Si llegó incompleto, llegaron menos de ${number(pago.entrega.qty)}. Revisa la cantidad.`);
    if (motivo === "otro" && !detalle.trim()) return setError("Cuéntanos qué pasó en una o dos frases.");
    const parts = [
      `Reportó sobre ${pago.entrega.folio}: ${MOTIVOS.find((item) => item.id === motivo)?.text}`,
      arrived !== null ? `llegaron ${number(arrived)} de ${number(pago.entrega.qty)} ${unit}` : "",
    ].filter(Boolean);
    const what = `${parts.join(", ")}${detalle.trim() ? `. «${detalle.trim()}»` : ""}${name.trim() ? `. Firmó ${name.trim()}` : ""}`;
    record(pago.emergencia, `Una persona de ${municipio}`, what);
    setError(null);
    setSent(what);
  }

  if (sent) {
    return (
      <div className={`${card} p-8 md:p-10`} role="status">
        <CircleCheck className="size-9 text-bosque-700" strokeWidth={1.8} aria-hidden />
        <p className="mt-5 font-display text-[26px] leading-tight font-semibold tracking-[-0.025em] text-tinta">Enviaste el reporte</p>
        <p className="mt-2 text-[16px] leading-relaxed text-tinta">Tu reporte quedó en la bitácora de la emergencia; coordinación lo ve hoy.</p>
        <p className="mt-5 border-l-2 border-linea pl-4 text-[15px] leading-relaxed text-niebla">{sent}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a href="#bitacora" className={button({ variant: "primary", size: "sm" })}>
            Verlo en la bitácora
          </a>
          <button
            type="button"
            className={button({ variant: "secondary", size: "sm" })}
            onClick={() => {
              setSent(null);
              setQty("");
              setDetalle("");
            }}
          >
            Enviar otro reporte
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className={`${card} space-y-7 p-8 md:p-10`} noValidate>
      <fieldset>
        <legend className={fieldLabel}>¿Qué pasó con esta entrega?</legend>
        <div className="flex flex-wrap gap-2">
          {MOTIVOS.map((item) => (
            <label
              key={item.id}
              className={`${pill(motivo === item.id)} cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-bosque-600`}
            >
              <input
                type="radio"
                name="motivo"
                value={item.id}
                checked={motivo === item.id}
                onChange={() => {
                  setMotivo(item.id);
                  setError(null);
                }}
                className="sr-only"
              />
              {item.label}
            </label>
          ))}
        </div>
      </fieldset>

      {askQty ? (
        <div>
          <label htmlFor="reporte-cantidad" className={fieldLabel}>
            ¿Cuántos {unit} llegaron?{motivo === "incompleto" ? "" : " (opcional)"}
          </label>
          <input
            id="reporte-cantidad"
            inputMode="numeric"
            value={qty}
            onChange={(event) => setQty(event.target.value)}
            placeholder={`De ${number(pago.entrega.qty)} que dice la entrega`}
            aria-invalid={error && motivo === "incompleto" ? true : undefined}
            aria-describedby={error ? "reporte-error" : undefined}
            className={`${field} num`}
          />
        </div>
      ) : null}

      <div>
        <label htmlFor="reporte-detalle" className={fieldLabel}>
          Cuéntanos más{motivo === "otro" ? "" : " (opcional)"}
        </label>
        <textarea
          id="reporte-detalle"
          value={detalle}
          onChange={(event) => setDetalle(event.target.value)}
          rows={3}
          maxLength={280}
          placeholder="Por ejemplo: llegaron cajas mojadas, o el camión no pasó por la vereda"
          className={`${field.replace("h-12 ", "")} resize-none py-3 leading-relaxed`}
        />
      </div>

      <div>
        <label htmlFor="reporte-nombre" className={fieldLabel}>
          Tu nombre (opcional)
        </label>
        <input id="reporte-nombre" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" className={field} />
      </div>

      {error ? (
        <p id="reporte-error" role="alert" className="text-[14.5px] font-medium text-alerta">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <button type="submit" className={button({ variant: "primary", size: "md" })}>
          Enviar el reporte
        </button>
        <p className="text-[13.5px] text-niebla">No necesitas cuenta. Queda a la vista de todos.</p>
      </div>
    </form>
  );
}

/** El texto al lado del formulario: qué pasa con el reporte y cómo confirma la junta. */
export function ReporteAyuda({ municipio }: { municipio: string }) {
  return (
    <div className="max-w-[30rem] space-y-5 text-[16px] leading-relaxed text-tinta">
      <p>Si eres de {municipio} y esta entrega no llegó como dice aquí, cuéntalo. Tu reporte queda en la bitácora pública de la emergencia y coordinación lo revisa hoy.</p>
      <p className="text-niebla">
        Un reporte no frena el pago por sí solo: lo frena la junta de acción comunal cuando confirma lo que de verdad llegó, con el código que le
        llega por SMS.{" "}
        <Link href="/confirmar" className="font-medium text-tinta underline decoration-humo underline-offset-4 hover:decoration-tinta">
          ¿Eres de la junta? Confirma aquí
        </Link>
      </p>
    </div>
  );
}
