"use client";

import { Building2, ChevronDown, MapPin, Store } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { NuevaAsignacion } from "@/components/asignaciones/nueva";
import { GiroAction, GiroDetail } from "@/components/giros/giro-panel";
import { CheckList, KeyTrack } from "@/components/keys";
import { PageHeader } from "@/components/page";
import { giroFor, payPhase, readyToOrder, type Giro } from "@/lib/giros";
import {
  findActor,
  KEYS,
  money,
  phaseOf,
  type Assignment,
  type Delivery,
  type KeyId,
  type KeyStatus,
  type Phase,
} from "@/lib/llaves";
import { assignmentsOf, keysOf, providersOf, setKey, useDemo } from "@/lib/store";
import { button, card, chip, dot, eyebrow, fieldBox, pill, sectionTitle } from "@/lib/ui";

type Tab = "abiertas" | Phase;

const TABS: { id: Tab; label: string }[] = [
  { id: "abiertas", label: "Por girar" },
  { id: "persona", label: "Lo decide una persona" },
  { id: "pagada", label: "Pagadas" },
];

const ORDER: Record<Phase, number> = { persona: 0, espera: 1, pagada: 2 };

export function Asignaciones() {
  const demo = useDemo();
  const [tab, setTab] = useState<Tab>("abiertas");

  const rows = assignmentsOf(demo).flatMap((assignment) =>
    assignment.deliveries.map((delivery) => {
      const keys = keysOf(delivery, demo);
      const giro = giroFor(demo, delivery.id);
      return { assignment, delivery, keys, giro, phase: payPhase(keys, giro) };
    }),
  );
  const matches = (row: (typeof rows)[number], id: Tab) => (id === "abiertas" ? row.phase !== "pagada" : row.phase === id);
  const visible = rows.filter((row) => matches(row, tab)).sort((a, b) => ORDER[a.phase] - ORDER[b.phase]);
  const held = rows.filter((row) => row.phase !== "pagada").reduce((sum, row) => sum + row.delivery.amount, 0);

  return (
    <>
      <PageHeader
        kicker="Asignaciones"
        title="Cada entrega se gira con tres llaves"
        aside={
          <Link href="#nueva" className={button({ variant: "primary" })}>
            Nueva asignación
          </Link>
        }
      >
        Una asignación descuenta del cupo de su rubro y se paga por entregas. Cada entrega se gira sola cuando giran sus
        tres llaves; entonces se ordena el giro, se revisa otra vez y quien paga registra el comprobante. Si una regla
        la frena, la decide una persona y su razón queda en la bitácora.
      </PageHeader>

      <section aria-labelledby="pagos">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className={eyebrow}>Pagos en curso</p>
            <h2 id="pagos" className={`${sectionTitle} mt-2`}>
              {money(Math.round(held * 10) / 10)} esperan sus llaves
            </h2>
          </div>
          <div role="tablist" aria-label="Filtrar pagos" className="flex flex-wrap gap-2">
            {TABS.map((item) => (
              <button key={item.id} role="tab" aria-selected={tab === item.id} onClick={() => setTab(item.id)} className={pill(tab === item.id)}>
                {item.label}
                <span
                  className={`num rounded-full px-2 text-[12.5px] ${
                    tab === item.id ? "bg-white/15" : item.id === "persona" ? "bg-alerta-50 text-alerta" : "bg-papel text-niebla"
                  }`}
                >
                  {rows.filter((row) => matches(row, item.id)).length}
                </span>
              </button>
            ))}
          </div>
        </div>

        <ul className="mt-6 space-y-3">
          {visible.map((row) => (
            <PaymentCard key={row.delivery.id} assignment={row.assignment} delivery={row.delivery} keys={row.keys} giro={row.giro} />
          ))}
        </ul>
        {visible.length === 0 ? (
          <p className={`${card} px-6 py-10 text-center text-niebla`}>
            {tab === "persona" ? "Ningún pago espera a una persona." : "No hay pagos en esta lista."}
          </p>
        ) : null}
      </section>

      <div className="mt-16">
        <NuevaAsignacion />
      </div>
    </>
  );
}

function statusOf(keys: Record<KeyId, KeyStatus>, giro?: Giro) {
  const phase = phaseOf(keys);
  if (giro?.state === "pagado") {
    return { tone: "ok" as const, label: "Pagada", line: `Se giraron ${money(giro.amount)} a ${giro.payeeName}, comprobante ${giro.receipt}` };
  }
  if (giro?.state === "ordenado") return { tone: "warn" as const, label: "Giro ordenado", line: `Espera el comprobante de ${giro.payer}.` };
  if (giro?.state === "retenido") return { tone: "alert" as const, label: "Giro retenido", line: giro.reason ?? "" };
  if (giro?.state === "rechazado" && phase === "pagada") return { tone: "alert" as const, label: "Giro bloqueado", line: giro.reason ?? "" };
  if (phase === "pagada") return { tone: "warn" as const, label: "Lista para girar", line: "Giraron las tres llaves: falta ordenar el giro." };
  if (phase === "persona") {
    const stopped = KEYS.find((key) => keys[key.id].state === "frenada")!;
    const reason = keys[stopped.id].checks.find((check) => check.state === "frenada")?.text ?? "";
    return { tone: "alert" as const, label: "Lo decide una persona", line: reason };
  }
  const waiting = KEYS.find((key) => keys[key.id].state === "espera")!;
  const detail = keys[waiting.id].checks.find((check) => check.state === "espera")?.text ?? "";
  return { tone: "warn" as const, label: `Falta la llave ${waiting.of}`, line: detail };
}

function PaymentCard({
  assignment,
  delivery,
  keys,
  giro,
}: {
  assignment: Assignment;
  delivery: Delivery;
  keys: Record<KeyId, KeyStatus>;
  giro?: Giro;
}) {
  const demo = useDemo();
  const [open, setOpen] = useState(false);
  const provider = providersOf(demo).find((item) => item.nit === assignment.provider)?.name ?? "Proveedor";
  const actor = findActor(assignment.actor)?.name ?? "Actor";
  const status = statusOf(keys, giro);
  const phase = payPhase(keys, giro);
  const row = { assignment, delivery };

  return (
    <li className={`${card} overflow-hidden`}>
      <div className="grid gap-6 p-6 md:grid-cols-[minmax(0,1fr)_22rem_8.5rem] md:items-center md:gap-10 md:p-7">
        <div className="min-w-0">
          <span className={chip(status.tone)}>
            <span className={dot(status.tone)} />
            {status.label}
          </span>
          <h3 className="mt-3 font-display text-[22px] leading-tight font-semibold tracking-[-0.025em]">{assignment.title}</h3>
          <p className="mt-1.5 text-[14.5px] text-niebla">
            Entrega {delivery.n} de {assignment.deliveries.length}
            {delivery.qty ? `: ${delivery.qty.toLocaleString("es-CO")} ${assignment.unit}` : ""}
          </p>
          {status.line ? (
            <p className={`mt-2 text-[14.5px] leading-snug ${status.tone === "alert" ? "text-alerta" : "text-tinta/80"}`}>{status.line}</p>
          ) : null}
        </div>
        <KeyTrack keys={keys} />
        <div className="md:text-right">
          <p className="num font-display text-[2.1rem] leading-none font-semibold tracking-[-0.035em]">
            {money(giro?.state === "pagado" ? giro.amount : delivery.amount)}
          </p>
          <p className="mt-2 text-[13.5px] text-niebla">{phase === "pagada" ? "girados" : "en la caja"}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-dashed border-linea px-6 py-4 md:px-7">
        <span className="flex items-center gap-1.5 text-[13.5px] text-niebla">
          <Store className="size-4" aria-hidden /> {provider}
        </span>
        <span className="flex items-center gap-1.5 text-[13.5px] text-niebla">
          <Building2 className="size-4" aria-hidden /> Compra: {actor}
        </span>
        <span className="flex items-center gap-1.5 text-[13.5px] text-niebla">
          <MapPin className="size-4" aria-hidden /> {assignment.municipality}
        </span>
        <span className={chip("example")}>Ejemplo</span>
        <div className="ml-auto flex flex-wrap gap-2">
          <button onClick={() => setOpen(!open)} aria-expanded={open} className={button({ variant: "secondary", size: "sm" })}>
            {open ? "Ocultar detalle" : "Ver detalle"}
            <ChevronDown className={`size-4 transition-transform duration-300 ${open ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {readyToOrder(keys, giro) || giro?.state === "ordenado" || giro?.state === "retenido" ? (
            <GiroAction row={row} keys={keys} giro={giro} onDecide={() => setOpen(true)} />
          ) : (
            <MainAction delivery={delivery} keys={keys} phase={phaseOf(keys)} onDecide={() => setOpen(true)} />
          )}
        </div>
      </div>

      {open ? (
        <Detail delivery={delivery} keys={keys} provider={provider}>
          {giro ? <GiroDetail row={row} giro={giro} /> : null}
        </Detail>
      ) : null}
    </li>
  );
}

function MainAction({
  delivery,
  keys,
  phase,
  onDecide,
}: {
  delivery: Delivery;
  keys: Record<KeyId, KeyStatus>;
  phase: Phase;
  onDecide: () => void;
}) {
  if (phase === "persona") {
    return (
      <button onClick={onDecide} className={button({ variant: "primary", size: "sm" })}>
        Decidir
      </button>
    );
  }
  if (keys.cupo.state === "espera") {
    return (
      <button
        onClick={() =>
          setKey(
            delivery.id,
            "cupo",
            {
              state: "girada",
              checks: [
                ...keys.cupo.checks.filter((check) => check.state === "girada"),
                { text: "Entrega aprobada hoy", source: "Firma del ordenador del gasto", state: "girada" },
              ],
            },
            { who: "Ordenador del gasto", what: `Aprobó la entrega ${delivery.n} (${money(delivery.amount)})` },
          )
        }
        className={button({ variant: "primary", size: "sm" })}
      >
        Aprobar la entrega
      </button>
    );
  }
  if (keys.recibido.state === "espera" && keys.datos.state === "girada") {
    return (
      <Link href="/recibidos" className={button({ variant: "primary", size: "sm" })}>
        Ver qué ve la junta
      </Link>
    );
  }
  if (keys.datos.state === "espera") {
    return (
      <Link href="/facturas" className={button({ variant: "primary", size: "sm" })}>
        Cargar la factura
      </Link>
    );
  }
  return null;
}

function Detail({
  delivery,
  keys,
  provider,
  children,
}: {
  delivery: Delivery;
  keys: Record<KeyId, KeyStatus>;
  provider: string;
  children?: ReactNode;
}) {
  const phase = phaseOf(keys);
  return (
    <div className="animate-aparece border-t border-linea bg-papel/60 px-6 py-6 md:px-7">
      <div className="grid gap-6 md:grid-cols-3">
        {KEYS.map((key) => (
          <div key={key.id}>
            <p className={eyebrow}>Llave {key.of}</p>
            <p className="mt-1 text-[13.5px] text-niebla">{key.what}</p>
            <div className="mt-3">
              <CheckList checks={keys[key.id].checks} />
            </div>
          </div>
        ))}
      </div>
      {phase === "persona" ? <Decision delivery={delivery} keys={keys} provider={provider} /> : null}
      {children}
    </div>
  );
}

function Decision({ delivery, keys, provider }: { delivery: Delivery; keys: Record<KeyId, KeyStatus>; provider: string }) {
  const [reason, setReason] = useState("");
  const stopped = KEYS.find((key) => keys[key.id].state === "frenada")!;
  const ready = reason.trim().length >= 10;

  function decide(turn: boolean) {
    const note = reason.trim();
    setKey(
      delivery.id,
      stopped.id,
      {
        state: turn ? "girada" : "frenada",
        checks: [
          ...keys[stopped.id].checks.filter((check) => !check.text.startsWith("Una persona")),
          {
            text: turn ? `Una persona giró la llave: «${note}»` : `Una persona la mantuvo frenada: «${note}»`,
            source: "Ordenador del gasto, hoy",
            state: turn ? "girada" : "frenada",
          },
        ],
      },
      {
        who: "Ordenador del gasto",
        what: `${turn ? "Giró" : "Mantuvo frenada"} la llave ${stopped.of} de la entrega ${delivery.n} a ${provider}: «${note}»`,
      },
    );
    setReason("");
  }

  return (
    <div className="mt-6 rounded-[22px] bg-white p-5 ring-1 ring-alerta/25">
      <p className="font-display text-[18px] font-semibold tracking-[-0.02em]">Una regla frenó la llave {stopped.of}</p>
      <p className="mt-1 text-[14.5px] text-niebla">Si la giras, tu razón queda en la bitácora y en el registro público del pago.</p>
      <label htmlFor={`razon-${delivery.id}`} className="mt-4 block text-[14px] font-medium">
        ¿Por qué?
      </label>
      <textarea
        id={`razon-${delivery.id}`}
        rows={2}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        placeholder="Por ejemplo: el precio subió por el transporte en lancha hasta la vereda"
        className={`${fieldBox} mt-2 resize-none py-3`}
      />
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button disabled={!ready} onClick={() => decide(true)} className={button({ variant: "accent", size: "sm" })}>
          Girar la llave
        </button>
        <button disabled={!ready} onClick={() => decide(false)} className={button({ variant: "danger", size: "sm" })}>
          Mantenerla frenada
        </button>
        {!ready ? <span className="text-[13.5px] text-niebla">Escribe la razón para poder decidir.</span> : null}
      </div>
    </div>
  );
}
