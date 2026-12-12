"use client";

import {
  ArrowRight,
  Camera,
  Check,
  ChevronDown,
  Download,
  FileCheck,
  FileCode,
  FileText,
  Files,
  Info,
  KeyRound,
  LoaderCircle,
  Lock,
  Paperclip,
  ShieldCheck,
  Store,
  TrendingUp,
  Upload,
  X,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";

import { CheckSteps } from "@/components/facturas/check-steps";
import { InvoiceReceipt, type ReceiptStatus } from "@/components/facturas/invoice-receipt";
import { KeyTrack } from "@/components/keys";
import {
  CHARGED,
  EXAMPLES,
  assignedOf,
  chargedWith,
  deliveryLabel,
  findExample,
  nitBase,
  parseInvoiceXml,
  pesos,
  sampleInvoiceXml,
  verifyInvoice,
  type ExampleId,
  type InvoiceCheck,
  type InvoiceDoc,
} from "@/lib/facturas";
import { ROWS, findProvider, findRow, money, phaseOf, type KeyId, type KeyStatus, type Row } from "@/lib/llaves";
import { addInvoice, keysOf, setKey, useDemo } from "@/lib/store";
import { button, card, chip, dot, eyebrow, fieldBox, iconTile } from "@/lib/ui";

const DEFAULT_DELIVERY = "medicamentos-novita-1";
const STEP_MS = 350;

type Source = { kind: "example"; id: ExampleId } | { kind: "file"; name: string; doc: InvoiceDoc };

interface Run {
  checks: InvoiceCheck[];
  shown: number;
  done: boolean;
  doc: InvoiceDoc;
}

interface Attachment {
  name: string;
  url: string | null;
}

const EXAMPLE_LOOK: Record<ExampleId, { icon: LucideIcon; tile: string }> = {
  correcta: { icon: FileCheck, tile: "bg-bosque-50 text-bosque-800" },
  repetida: { icon: Files, tile: "bg-alerta-50 text-alerta" },
  sobrecosto: { icon: TrendingUp, tile: "bg-maiz-50 text-maiz-800" },
};

const MISSING: Record<KeyId, string> = { cupo: "el cupo", datos: "los datos", recibido: "el recibido" };

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Deja el resultado en la demo: la llave de Datos gira o se frena, y queda en la bitácora. */
function commit(doc: InvoiceDoc, row: Row, checks: InvoiceCheck[], known: boolean) {
  const alerts = checks.filter((check) => check.state === "frenada");
  const stored = checks
    .filter((check) => check.id !== "recibido" || check.state === "girada")
    .map(({ text, source, state }) => ({ text, source, state }));
  const label = deliveryLabel(row);

  // La factura se registra aunque la frenen: si una persona gira la llave después, el giro
  // necesita su CUFE, y un CUFE frenado tampoco se puede volver a cobrar en otra entrega.
  if (!known) {
    addInvoice({
      cufe: doc.cufe,
      delivery: row.delivery.id,
      provider: doc.nit,
      total: doc.total / 1e6,
      unitPrice: doc.lines[0]?.unitPrice ?? 0,
      qty: doc.lines.reduce((sum, line) => sum + line.qty, 0),
    });
  }

  if (alerts.length === 0) {
    setKey(
      row.delivery.id,
      "datos",
      { state: "girada", checks: stored },
      { who: doc.issuer, what: `Factura ${doc.number} verificada sin alertas: giró la llave de Datos de ${label}` },
    );
    return;
  }

  setKey(
    row.delivery.id,
    "datos",
    { state: "frenada", checks: stored },
    {
      who: "Revisión de facturas",
      what: `Frenó la factura ${doc.number} de ${doc.issuer} para ${label}: ${alerts.map((check) => check.alert.toLowerCase()).join(", ")}`,
    },
  );
}

export function InvoiceDesk() {
  const demo = useDemo();
  const [deliveryId, setDeliveryId] = useState(DEFAULT_DELIVERY);
  const [source, setSource] = useState<Source | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const timers = useRef<number[]>([]);
  const panel = useRef<HTMLDivElement>(null);
  const aside = useRef<HTMLElement>(null);

  const row = findRow(deliveryId) ?? ROWS[0];
  const doc = source?.kind === "example" ? (findExample(source.id)?.doc ?? null) : (source?.doc ?? null);
  const keys = keysOf(row.delivery, demo);
  const checking = Boolean(run && !run.done);
  const alerts = run?.done ? run.checks.filter((check) => check.state === "frenada") : [];
  const status: ReceiptStatus = !run ? "idle" : !run.done ? "checking" : alerts.length > 0 ? "alerts" : "clean";

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => window.clearTimeout(timer));
  }, []);

  // La columna del recibo se queda a la vista al bajar. Si es más alta que la pantalla, se pega por abajo
  // para que siempre se vean las llaves.
  useEffect(() => {
    const element = aside.current;
    if (!element) return;
    const place = () => {
      element.style.top = `${Math.min(96, window.innerHeight - element.offsetHeight - 24)}px`;
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(element);
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
    };
  }, []);

  // La foto de la constancia se muestra desde la memoria del navegador; se libera al cambiarla.
  useEffect(() => {
    const url = attachment?.url;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [attachment?.url]);

  function stopRun() {
    timers.current.splice(0).forEach((timer) => window.clearTimeout(timer));
    setRun(null);
  }

  function chooseDelivery(id: string) {
    stopRun();
    setDeliveryId(id);
  }

  function chooseExample(id: ExampleId) {
    stopRun();
    setFileError(null);
    setSource({ kind: "example", id });
    const example = findExample(id);
    if (example) setDeliveryId(example.delivery);
  }

  async function readInvoiceFile(file: File | undefined) {
    if (!file) return;
    stopRun();
    setFileError(null);
    if (!/\.xml$/i.test(file.name) && !/xml/.test(file.type)) {
      setFileError("Sube el XML de la factura electrónica: es el archivo que trae el CUFE y los ítems. El PDF no se puede verificar.");
      return;
    }
    if (file.size > 3_000_000) {
      setFileError("El archivo pesa más de 3 MB. Una factura electrónica suele pesar menos de 100 KB.");
      return;
    }
    const parsed = parseInvoiceXml(await file.text());
    if (!parsed.ok) {
      setFileError(parsed.error);
      return;
    }
    setSource({ kind: "file", name: file.name, doc: parsed.doc });
    // Si el emisor es proveedor de alguna asignación, elige la entrega suya que espera factura.
    const ofIssuer = ROWS.filter((item) => nitBase(item.assignment.provider) === nitBase(parsed.doc.nit));
    const waiting = ofIssuer.find((item) => keysOf(item.delivery, demo).datos.state !== "girada") ?? ofIssuer[0];
    if (waiting) setDeliveryId(waiting.delivery.id);
  }

  function dropInvoice(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    void readInvoiceFile(event.dataTransfer.files[0]);
  }

  function downloadSample() {
    const example = EXAMPLES[0];
    const blob = new Blob([sampleInvoiceXml(example.doc)], { type: "application/xml" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `factura-ejemplo-${example.doc.number}.xml`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function attach(file: File | undefined) {
    if (!file) return;
    stopRun();
    setAttachment({ name: file.name, url: file.type.startsWith("image/") ? URL.createObjectURL(file) : null });
  }

  function verify() {
    if (!doc) return;
    timers.current.splice(0).forEach((timer) => window.clearTimeout(timer));
    const target = row;
    const checks = verifyInvoice(doc, target, chargedWith(demo.invoices), attachment?.name ?? null);
    const known =
      demo.invoices.some((invoice) => invoice.cufe === doc.cufe && invoice.delivery === target.delivery.id) ||
      CHARGED.some((invoice) => invoice.cufe === doc.cufe && invoice.delivery === target.delivery.id);

    const finish = () => {
      commit(doc, target, checks, known);
      setRun((current) => current && { ...current, shown: checks.length, done: true });
    };

    if (reducedMotion()) {
      setRun({ checks, shown: checks.length, done: false, doc });
      finish();
    } else {
      setRun({ checks, shown: 0, done: false, doc });
      checks.forEach((_, index) => {
        timers.current.push(
          window.setTimeout(() => setRun((current) => current && { ...current, shown: index + 1 }), STEP_MS * (index + 1)),
        );
      });
      timers.current.push(window.setTimeout(finish, STEP_MS * checks.length + 300));
    }

    window.setTimeout(() => panel.current?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "nearest" }), 60);
  }

  function undo() {
    setKey(row.delivery.id, "datos", row.delivery.keys.datos);
    stopRun();
  }

  function resetInvoice() {
    stopRun();
    setSource(null);
    setAttachment(null);
    setFileError(null);
  }

  const provider = findProvider(row.assignment.provider);
  const origin = !source
    ? null
    : source.kind === "file"
      ? `Leída de ${source.name}`
      : `${findExample(source.id)?.label ?? "Factura"} · ejemplo`;

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-10">
      <section aria-label="Cargar la factura" className={`${card} overflow-hidden`}>
        <div className="divide-y divide-dashed divide-linea">
          <Step n={1} id="paso-entrega" title="Elige la entrega" filled>
            <div className="relative">
              <select
                aria-labelledby="paso-entrega"
                value={deliveryId}
                onChange={(event) => chooseDelivery(event.target.value)}
                className={`${fieldBox} h-14 cursor-pointer appearance-none pr-12 font-medium`}
              >
                {ROWS.map((item) => (
                  <option key={item.delivery.id} value={item.delivery.id}>
                    {deliveryLabel(item)}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-niebla" />
            </div>
            <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13.5px] text-niebla">
              <span className="inline-flex items-center gap-1.5">
                <Store className="size-4" aria-hidden />
                {provider?.name ?? row.assignment.provider}
              </span>
              <span className="num">
                {row.delivery.qty.toLocaleString("es-CO")} {row.assignment.unit} a {pesos(row.assignment.unitPrice)}
              </span>
              <span>
                Asignados <span className="num font-semibold text-tinta">{money(assignedOf(row))}</span>
              </span>
              <DatosChip status={keys.datos} />
            </div>
          </Step>

          <Step n={2} id="paso-factura" title="Sube la factura electrónica" filled={Boolean(doc)}>
            {source?.kind === "file" ? (
              <div className="flex items-center gap-4 rounded-[22px] bg-bosque-50/70 px-5 py-4 ring-1 ring-bosque-100 ring-inset">
                <span className={`${iconTile} bg-white`}>
                  <FileCheck className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">{source.name}</span>
                  <span className="block text-[13.5px] text-niebla">
                    Leída: factura {source.doc.number} de {source.doc.issuer}
                  </span>
                </span>
                <button type="button" onClick={resetInvoice} className={button({ variant: "ghost", size: "sm" })}>
                  <X className="size-4" aria-hidden />
                  Quitar
                </button>
              </div>
            ) : (
              <label
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={dropInvoice}
                className={`flex cursor-pointer flex-wrap items-center gap-4 rounded-[22px] border-2 border-dashed px-5 py-5 transition-colors duration-200 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-maiz-400 ${
                  dragging ? "border-bosque-600 bg-bosque-50" : "border-linea hover:border-bosque-200 hover:bg-papel/70"
                }`}
              >
                <input
                  type="file"
                  accept=".xml,text/xml,application/xml"
                  className="sr-only"
                  onChange={(event) => {
                    void readInvoiceFile(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
                <span className={iconTile}>
                  <FileCode className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1 basis-56">
                  <span className="block text-[15px] font-semibold">Sube el XML de la factura</span>
                  <span className="block text-[13.5px] leading-snug text-niebla">
                    Arrástralo aquí o elígelo. Es el archivo que trae el CUFE, no el PDF.
                  </span>
                </span>
                <span className={button({ variant: "secondary", size: "sm" })}>
                  <Upload className="size-4" aria-hidden />
                  Elegir archivo
                </span>
              </label>
            )}
            {fileError ? (
              <p role="alert" className="mt-2.5 text-[13.5px] leading-snug text-alerta">
                {fileError}
              </p>
            ) : null}
            <button
              type="button"
              onClick={downloadSample}
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-full text-[13.5px] font-medium text-bosque-700 underline-offset-4 hover:underline"
            >
              <Download className="size-4" aria-hidden />
              Descargar un XML de ejemplo para probar
            </button>

            <p id="ejemplos" className="mt-6 mb-3 text-[14px] font-semibold">
              O usa una factura de ejemplo
            </p>
            <div role="radiogroup" aria-labelledby="ejemplos" className="grid gap-3 sm:grid-cols-3">
              {EXAMPLES.map((example) => {
                const selected = source?.kind === "example" && source.id === example.id;
                const look = EXAMPLE_LOOK[example.id];
                const Icon = look.icon;
                return (
                  <label
                    key={example.id}
                    className={`relative flex cursor-pointer flex-col rounded-[20px] bg-white p-4 transition-shadow duration-200 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-maiz-400 ${
                      selected ? "ring-2 ring-bosque-700" : "ring-1 ring-linea hover:ring-bosque-200"
                    }`}
                  >
                    <input
                      type="radio"
                      name="factura-ejemplo"
                      value={example.id}
                      checked={selected}
                      onChange={() => chooseExample(example.id)}
                      className="sr-only"
                    />
                    <span className="flex items-start justify-between gap-2">
                      <span className={`grid size-10 place-items-center rounded-xl ${look.tile}`}>
                        <Icon className="size-[18px]" strokeWidth={2.1} aria-hidden />
                      </span>
                      <span
                        aria-hidden
                        className={`grid size-5 place-items-center rounded-full transition-colors duration-200 ${
                          selected ? "bg-bosque-800 text-white" : "ring-1 ring-linea ring-inset"
                        }`}
                      >
                        {selected ? <Check className="size-3" strokeWidth={3} /> : null}
                      </span>
                    </span>
                    <span className="mt-3 text-[15px] leading-tight font-semibold">{example.label}</span>
                    <span className="mt-1 text-[13px] leading-snug text-niebla">{example.hint}</span>
                  </label>
                );
              })}
            </div>
          </Step>

          <Step n={3} id="paso-recibido" title="Adjunta la constancia de recibido" note="Opcional" filled={Boolean(attachment)}>
            {attachment ? (
              <div className="flex items-center gap-4 rounded-[22px] bg-bosque-50/70 px-5 py-4 ring-1 ring-bosque-100 ring-inset">
                {attachment.url ? (
                  <Image
                    src={attachment.url}
                    alt="Foto de la constancia de recibido"
                    width={44}
                    height={44}
                    unoptimized
                    className="size-11 rounded-2xl object-cover ring-1 ring-linea"
                  />
                ) : (
                  <span className={`${iconTile} bg-white`}>
                    <FileText className="size-5" aria-hidden />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">{attachment.name}</span>
                  <span className="block text-[13.5px] text-niebla">Constancia adjunta a la factura</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    stopRun();
                    setAttachment(null);
                  }}
                  className={button({ variant: "ghost", size: "sm" })}
                >
                  <X className="size-4" aria-hidden />
                  Quitar
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-wrap items-center gap-4 rounded-[22px] border-2 border-dashed border-linea px-5 py-4 transition-colors duration-200 hover:border-bosque-200 hover:bg-papel/70 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-maiz-400">
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  className="sr-only"
                  onChange={(event) => {
                    attach(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
                <span className={iconTile}>
                  <Camera className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1 basis-56">
                  <span className="block text-[15px] font-semibold">Sube la constancia firmada</span>
                  <span className="block text-[13.5px] leading-snug text-niebla">Foto o PDF del acta de entrega.</span>
                </span>
                <span className={button({ variant: "secondary", size: "sm" })}>
                  <Paperclip className="size-4" aria-hidden />
                  Adjuntar
                </span>
              </label>
            )}
            <p className="mt-3 flex gap-2 text-[13.5px] leading-relaxed text-niebla">
              <Info className="mt-[3px] size-4 shrink-0" aria-hidden />
              <span>
                También puede llegar después: quien recibe confirma con un código en{" "}
                <Link href="/recibidos" className="font-medium text-bosque-700 underline underline-offset-4 hover:text-bosque-900">
                  Recibidos
                </Link>
                . La llave de Recibido solo la gira quien recibió.
              </span>
            </p>
          </Step>
        </div>

        <div className="flex flex-col gap-4 border-t border-linea bg-papel/60 px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="text-[13.5px] leading-snug text-niebla">
            {doc ? (
              <>
                Seis revisiones a la factura <span className="num font-semibold text-tinta">{doc.number}</span> antes de girar la
                llave de Datos.
              </>
            ) : (
              "Elige o sube una factura para verificarla."
            )}
          </p>
          <button type="button" onClick={verify} disabled={!doc || checking} className={button({ size: "lg" })}>
            {checking ? (
              <>
                <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden />
                Verificando…
              </>
            ) : (
              <>
                Verificar factura
                <ArrowRight className="size-5 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden />
              </>
            )}
          </button>
        </div>

        {run ? (
          <div ref={panel} className="border-t border-linea px-6 pt-7 pb-8 sm:px-8" aria-live="polite">
            <p className={eyebrow}>Revisión de la factura {run.doc.number}</p>
            <div className="mt-4">
              <CheckSteps checks={run.checks} shown={run.shown} />
            </div>
            {run.done ? (
              <Outcome
                alerts={alerts}
                row={row}
                doc={run.doc}
                keys={keys}
                onReset={resetInvoice}
                onUndo={undo}
              />
            ) : null}
          </div>
        ) : null}
      </section>

      <aside ref={aside} aria-label="Factura leída y llaves de la entrega" className="space-y-6 lg:sticky">
        <InvoiceReceipt doc={doc} origin={origin} status={status} alerts={alerts.length} />
        <KeysCard row={row} keys={keys} />
      </aside>
    </div>
  );
}

function Step({
  n,
  id,
  title,
  note,
  filled,
  children,
}: {
  n: number;
  id: string;
  title: string;
  note?: string;
  filled: boolean;
  children: ReactNode;
}) {
  return (
    <div className="px-6 py-7 sm:px-8">
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className={`grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-semibold transition-colors duration-300 ${
            filled ? "bg-maiz-400 text-bosque-950" : "bg-white text-niebla ring-1 ring-linea ring-inset"
          }`}
        >
          {n}
        </span>
        <h2 id={id} className="font-display text-[19px] font-semibold tracking-[-0.02em]">
          {title}
        </h2>
        {note ? <span className="text-[13px] text-niebla">{note}</span> : null}
      </div>
      <div className="mt-4">{children}</div>
    </div>
  );
}

function DatosChip({ status }: { status: KeyStatus }) {
  if (status.state === "girada")
    return (
      <span className={chip("ok")}>
        <span className={dot("ok")} />
        Datos ya giró
      </span>
    );
  if (status.state === "frenada")
    return (
      <span className={chip("alert")}>
        <span className={dot("alert")} />
        Datos frenada
      </span>
    );
  return (
    <span className={chip("warn")}>
      <span className={dot("warn")} />
      Datos espera la factura
    </span>
  );
}

function Outcome({
  alerts,
  row,
  doc,
  keys,
  onReset,
  onUndo,
}: {
  alerts: InvoiceCheck[];
  row: Row;
  doc: InvoiceDoc;
  keys: Record<KeyId, KeyStatus>;
  onReset: () => void;
  onUndo: () => void;
}) {
  const total = money(doc.total / 1e6);
  const undo = (
    <button
      type="button"
      onClick={onUndo}
      className="mt-3 rounded-full text-[13px] text-niebla underline underline-offset-4 hover:text-tinta"
    >
      Deshacer esta verificación (solo en la demo)
    </button>
  );

  if (alerts.length > 0) {
    const names = alerts.map((check) => check.alert.toLowerCase());
    const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} y ${names.at(-1)}` : names[0];
    return (
      <div className="animate-aparece mt-6">
        <div className="rounded-[22px] bg-alerta-50 p-5 ring-1 ring-alerta/20 ring-inset sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-alerta text-white">
              <Lock className="size-5" strokeWidth={2.2} aria-hidden />
            </span>
            <div>
              <p className="font-display text-[21px] font-semibold tracking-[-0.02em]">El pago queda frenado</p>
              <p className="mt-1 text-[15px] leading-relaxed text-tinta/80">
                {alerts.length === 1 ? "La factura tiene una alerta" : `La factura tiene ${alerts.length} alertas`}: {list}. Los{" "}
                <span className="num font-semibold text-tinta">{total}</span> no se giran: una persona revisa el caso y decide en
                Asignaciones.
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <Link href="/asignaciones" className={button({ size: "sm" })}>
                  Decidir en Asignaciones
                  <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden />
                </Link>
                <button type="button" onClick={onReset} className={button({ variant: "secondary", size: "sm" })}>
                  Probar otra factura
                </button>
              </div>
            </div>
          </div>
        </div>
        {undo}
      </div>
    );
  }

  const missing = (["cupo", "recibido"] as const).filter((key) => keys[key].state !== "girada");
  const released = phaseOf(keys) === "pagada";

  if (released) {
    return (
      <div className="animate-aparece mt-6">
        <div className="rounded-[22px] bg-bosque-900 p-5 text-white sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-maiz-400 text-bosque-950">
              <KeyRound className="size-5" strokeWidth={2.2} aria-hidden />
            </span>
            <div>
              <p className="font-display text-[21px] font-semibold tracking-[-0.02em]">Giraron las tres llaves</p>
              <p className="mt-1 text-[15px] leading-relaxed text-white/80">
                Giró la llave de Datos y ya habían girado Cupo y Recibido: el pago de{" "}
                <span className="num font-semibold text-maiz-400">{total}</span> a {doc.issuer} queda liberado.
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <Link href="/tablero" className={button({ variant: "light", size: "sm" })}>
                  Ver el tablero
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
                <button type="button" onClick={onReset} className={button({ variant: "outlineLight", size: "sm" })}>
                  Probar otra factura
                </button>
              </div>
            </div>
          </div>
        </div>
        {undo}
      </div>
    );
  }

  const waitsReceipt = missing.includes("recibido");
  return (
    <div className="animate-aparece mt-6">
      <div className="rounded-[22px] bg-bosque-50 p-5 ring-1 ring-bosque-100 ring-inset sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-bosque-800 text-maiz-400">
            <ShieldCheck className="size-5" strokeWidth={2.2} aria-hidden />
          </span>
          <div>
            <p className="font-display text-[21px] font-semibold tracking-[-0.02em]">Giró la llave de Datos</p>
            <p className="mt-1 text-[15px] leading-relaxed text-tinta/80">
              La factura pasó las revisiones sin alertas. El pago de <span className="num font-semibold text-tinta">{total}</span>{" "}
              sigue retenido: falta {missing.map((key) => MISSING[key]).join(" y ")}.{" "}
              {waitsReceipt
                ? `Se libera cuando quien recibió en ${row.assignment.municipality} confirme con su código.`
                : "Se libera cuando se apruebe el cupo en Asignaciones."}
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Link href={waitsReceipt ? "/recibidos" : "/asignaciones"} className={button({ size: "sm" })}>
                {waitsReceipt ? "Ir a Recibidos" : "Ir a Asignaciones"}
                <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden />
              </Link>
              <button type="button" onClick={onReset} className={button({ variant: "secondary", size: "sm" })}>
                Probar otra factura
              </button>
            </div>
          </div>
        </div>
      </div>
      {undo}
    </div>
  );
}

function KeysCard({ row, keys }: { row: Row; keys: Record<KeyId, KeyStatus> }) {
  const phase = phaseOf(keys);
  const pay =
    phase === "pagada"
      ? { tone: "ok" as const, label: "Pago liberado" }
      : phase === "persona"
        ? { tone: "alert" as const, label: "Pago frenado" }
        : { tone: "warn" as const, label: "Pago retenido" };

  return (
    <div className={`${card} p-6`}>
      <p className={eyebrow}>Llaves de la entrega</p>
      <p className="mt-1.5 font-display text-[18px] leading-snug font-semibold tracking-[-0.02em]">{deliveryLabel(row)}</p>
      <div className="mt-5">
        <KeyTrack keys={keys} />
      </div>
      <div className="mt-5 flex items-center justify-between gap-3 border-t border-dashed border-linea pt-4">
        <span className={chip(pay.tone)}>
          <span className={dot(pay.tone)} />
          {pay.label}
        </span>
        <span className="text-[13px] text-niebla">
          Asignados <span className="num font-display text-[19px] font-semibold text-tinta">{money(assignedOf(row))}</span>
        </span>
      </div>
    </div>
  );
}
