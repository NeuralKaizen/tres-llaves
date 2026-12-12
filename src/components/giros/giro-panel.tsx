"use client";

import { useState } from "react";

import { CheckList } from "@/components/keys";
import { shortCufe } from "@/lib/facturas";
import {
  GIRO_STATE_LABEL,
  askDian,
  checkBeforeGiro,
  invoiceFor,
  payerOf,
  readyToOrder,
  type Giro,
} from "@/lib/giros";
import { money, type KeyId, type KeyStatus, type Row } from "@/lib/llaves";
import { saveGiro, useDemo } from "@/lib/store";
import { button, chip, dot, eyebrow, fieldBox } from "@/lib/ui";

const lowerFirst = (text = "") => text.charAt(0).toLowerCase() + text.slice(1);

const TONE: Record<Giro["state"], "ok" | "warn" | "alert"> = {
  ordenado: "warn",
  pagado: "ok",
  retenido: "alert",
  rechazado: "alert",
};

/** El botón del giro en la tarjeta de pago: ordenarlo, registrar el comprobante o ir a decidir. */
export function GiroAction({
  row,
  keys,
  giro,
  onDecide,
}: {
  row: Row;
  keys: Record<KeyId, KeyStatus>;
  giro?: Giro;
  onDecide: () => void;
}) {
  const demo = useDemo();
  const [busy, setBusy] = useState(false);

  async function order() {
    setBusy(true);
    try {
      const invoice = invoiceFor(demo, row.delivery.id);
      const dian = invoice ? await askDian(invoice.cufe, row.assignment.provider) : ({ source: "simulado" } as const);
      const result = checkBeforeGiro(row, keys, demo, dian);
      const next: Giro = {
        id: `giro-${row.delivery.id}-${Date.now().toString(36)}`,
        delivery: row.delivery.id,
        cufe: result.cufe,
        payee: result.payee.nit,
        payeeName: result.payee.name,
        amount: result.amount,
        state: result.state,
        at: new Date().toISOString(),
        payer: payerOf(row.assignment.actor),
        checks: result.checks,
        flags: result.flags,
        reason: result.reason,
      };
      const of = `la entrega ${row.delivery.n} de ${row.assignment.title}`;
      const what =
        result.state === "ordenado"
          ? `Ordenó girar ${money(next.amount)} a ${next.payeeName} por ${of}`
          : result.state === "retenido"
            ? `Retuvo un giro de ${money(next.amount)} a ${next.payeeName} por ${of}: ${lowerFirst(result.reason)}`
            : `Bloqueó un giro de ${money(next.amount)} por ${of}: ${lowerFirst(result.reason)}`;
      await saveGiro(next, result.state === "ordenado" ? "Ordenador del gasto" : "Revisión antes del giro", what);
      if (result.state !== "ordenado") onDecide();
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (!giro) return;
    setBusy(true);
    try {
      const receipt = `CMP-${Math.floor(100000 + Math.random() * 900000)}`;
      await saveGiro(
        { ...giro, state: "pagado", receipt, paidAt: new Date().toISOString() },
        giro.payer,
        `Registró el comprobante ${receipt}: giró ${money(giro.amount)} a ${giro.payeeName}`,
      );
    } finally {
      setBusy(false);
    }
  }

  if (readyToOrder(keys, giro)) {
    return (
      <button onClick={order} disabled={busy} className={button({ variant: "accent", size: "sm" })}>
        {busy ? "Revisando antes de girar…" : giro?.state === "rechazado" ? "Intentar el giro otra vez" : "Ordenar el giro"}
      </button>
    );
  }
  if (giro?.state === "ordenado") {
    return (
      <button onClick={confirm} disabled={busy} className={button({ variant: "primary", size: "sm" })}>
        {busy ? "Registrando…" : `Registrar comprobante (${giro.payer})`}
      </button>
    );
  }
  if (giro?.state === "retenido") {
    return (
      <button onClick={onDecide} className={button({ variant: "primary", size: "sm" })}>
        Decidir el giro
      </button>
    );
  }
  return null;
}

/** El detalle del giro: qué se revisó justo antes, a quién va, el comprobante y la decisión si quedó retenido. */
export function GiroDetail({ row, giro }: { row: Row; giro: Giro }) {
  const facts = [
    { label: "A quién", value: giro.payeeName },
    { label: "Quién paga", value: giro.payer },
    { label: "Factura", value: giro.cufe ? `CUFE ${shortCufe(giro.cufe)}` : "Sin factura" },
    ...(giro.receipt ? [{ label: "Comprobante", value: giro.receipt }] : []),
  ];

  return (
    <div className="mt-6 rounded-[22px] bg-white p-5 ring-1 ring-linea">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={eyebrow}>El giro</p>
        <span className={chip(TONE[giro.state])}>
          <span className={dot(TONE[giro.state])} />
          {GIRO_STATE_LABEL[giro.state]} · {money(giro.amount)}
        </span>
      </div>
      <dl className="mt-4 grid gap-x-6 gap-y-3 text-[14px] sm:grid-cols-2 lg:grid-cols-4">
        {facts.map((fact) => (
          <div key={fact.label}>
            <dt className="text-niebla">{fact.label}</dt>
            <dd className="mt-0.5 font-medium text-tinta">{fact.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-5 text-[13.5px] text-niebla">Lo que se revisó justo antes de girar</p>
      <div className="mt-3">
        <CheckList checks={giro.checks} />
      </div>
      {giro.state === "retenido" ? <GiroDecision row={row} giro={giro} /> : null}
      {giro.state === "rechazado" ? (
        <p className="mt-5 rounded-2xl bg-alerta-50 px-4 py-3 text-[14px] text-alerta">
          Esta regla no la salta nadie. Para girar hay que cargar otra factura o ampliar la asignación, y volver a intentar.
        </p>
      ) : null}
    </div>
  );
}

function GiroDecision({ row, giro }: { row: Row; giro: Giro }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = reason.trim().length >= 10 && !busy;

  async function decide(release: boolean) {
    const note = reason.trim();
    setBusy(true);
    try {
      await saveGiro(
        {
          ...giro,
          state: release ? "ordenado" : "rechazado",
          reason: release ? undefined : `Una persona lo bloqueó: «${note}»`,
          checks: [
            ...giro.checks,
            {
              text: release ? `Una persona liberó el giro: «${note}»` : `Una persona bloqueó el giro: «${note}»`,
              source: "Ordenador del gasto, hoy",
              state: release ? "girada" : "frenada",
            },
          ],
        },
        "Ordenador del gasto",
        `${release ? "Liberó" : "Bloqueó"} el giro de ${money(giro.amount)} a ${giro.payeeName} (entrega ${row.delivery.n} de ${row.assignment.title}): «${note}»`,
      );
      setReason("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 rounded-[22px] bg-papel/70 p-5 ring-1 ring-alerta/25">
      <p className="font-display text-[18px] font-semibold tracking-[-0.02em]">Una revisión retuvo el giro</p>
      <p className="mt-1 text-[14.5px] text-niebla">
        Si lo liberas, tu razón queda sellada en la bitácora de giros y ya no se puede borrar sin que se note.
      </p>
      <label htmlFor={`razon-giro-${giro.id}`} className="mt-4 block text-[14px] font-medium">
        ¿Por qué?
      </label>
      <textarea
        id={`razon-giro-${giro.id}`}
        rows={2}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        placeholder="Por ejemplo: verifiqué el endoso con la fiducia y el tenedor es correcto"
        className={`${fieldBox} mt-2 resize-none py-3`}
      />
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button disabled={!ready} onClick={() => decide(true)} className={button({ variant: "accent", size: "sm" })}>
          Liberar el giro
        </button>
        <button disabled={!ready} onClick={() => decide(false)} className={button({ variant: "danger", size: "sm" })}>
          Bloquearlo
        </button>
        {reason.trim().length < 10 ? <span className="text-[13.5px] text-niebla">Escribe la razón para poder decidir.</span> : null}
      </div>
    </div>
  );
}
