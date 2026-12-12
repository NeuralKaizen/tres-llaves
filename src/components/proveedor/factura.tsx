"use client";

import { ArrowUpRight, FileUp, ScanSearch } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import type { FacturaLeida } from "@/app/api/factura/route";

import { KeyRow, StateIcon } from "@/components/base/llaves";
import { HOY } from "@/lib/datos";
import { registrarFactura } from "@/lib/flujos";
import { money, number, pesos, type Check, type KeyState, type Provider } from "@/lib/llaves";
import { bytesABase64, pdfDeEjemplo } from "@/lib/motor/pdf-ejemplo";
import { easeSalida } from "@/lib/motion";
import { ejemplosDeFactura, facturaDe, revisarPorParte, type FacturaInput, type ParteFactura } from "@/lib/proveedor/facturas";
import { estadoDe, motivoFrenado } from "@/lib/proveedor/panel";
import { worst } from "@/lib/revisiones";
import { blockTitle, button, card, pill } from "@/lib/ui";
import type { Pago } from "@/lib/vista";

import { Sello } from "./capitulo";

interface Form {
  number: string;
  date: string;
  qty: string;
  unitPrice: string;
}

/** Lo que Claude leyó de un PDF: lo que no cabe en el formulario se guarda aparte para revisarlo. */
interface Lectura {
  archivo: string;
  /** Para abrir el PDF que se leyó. */
  url: string;
  modelo: string;
  ms: number;
  cufe: string;
  nitEmisor: string;
  totalImpreso: number;
  observaciones: string;
  /** Cuántas líneas traía la factura. */
  lineas: number;
}

type RespuestaFactura = { estado: "ok"; modelo: string; ms: number; data: FacturaLeida } | { estado: "error"; codigo: string; mensaje: string };

const MAX_PDF = 3 * 1024 * 1024;

const toInput = (form: Form, lectura: Lectura | null): FacturaInput => ({
  number: form.number,
  date: form.date,
  qty: Number(form.qty || 0),
  unitPrice: Number(form.unitPrice || 0),
  ...(lectura ? { cufe: lectura.cufe, nitEmisor: lectura.nitEmisor || undefined } : {}),
});

/** Lo que mira cada revisión, en el orden de `revisarPorParte`. Se ve mientras la lupa todavía no llega. */
const QUE_MIRA = [
  "Quién factura",
  "Que la DIAN reconozca el número y la fecha",
  "Que nadie haya cobrado esta factura",
  "El precio frente a lo pactado",
  "El precio frente a la mediana",
  "La cantidad frente a la entrega",
];

/** Segundos que la lupa se queda en cada parte de la factura. */
const PASO_LUPA = 0.6;

const soloDigitos = (value: string) => value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
const conPuntos = (digits: string) => (digits ? Number(digits).toLocaleString("es-CO") : "");

const inline =
  "num w-full rounded-lg bg-papel px-2.5 py-1.5 text-tinta outline-none ring-1 ring-inset ring-linea transition-shadow placeholder:text-humo hover:ring-humo focus:ring-2 focus:ring-tinta disabled:bg-transparent disabled:px-0 disabled:ring-0";

/**
 * La factura de una entrega "bajo la lupa": la factura a la izquierda, que el proveedor llena como un documento, y a la
 * derecha cada revisión. Al elegir un ejemplo o salir de un campo, la lupa recorre la factura parte por parte y deja
 * marcado lo que pasó y lo que se frenó. Al enviarla, cae el sello de la llave de Datos.
 */
export function FacturaEntrega({
  pago,
  provider,
  todos,
  sent,
  onSent,
}: {
  pago: Pago;
  provider: Provider;
  todos: Pago[];
  sent: boolean;
  onSent: () => void;
  /** Si llegaste a la página por esta entrega (la página la lleva a la vista). */
  focus?: boolean;
}) {
  const reduce = useReducedMotion();
  const [form, setForm] = useState<Form>({ number: "", date: HOY, qty: String(pago.entrega.qty), unitPrice: "" });
  const [example, setExample] = useState<string | null>(null);
  // La revisión que mira la lupa; 99 = terminó (las marcas se ven todas).
  const [step, setStep] = useState(99);
  const [foco, setFoco] = useState<ParteFactura | null>(null);
  // La factura leída de un PDF, si se subió uno.
  const [lectura, setLectura] = useState<Lectura | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [avisoPdf, setAvisoPdf] = useState<string | null>(null);

  const input = toInput(form, lectura);
  const ready = form.number.trim().length > 0 && input.qty > 0 && input.unitPrice > 0 && form.date.length === 10;
  const revisiones = ready ? revisarPorParte(input, pago, provider, todos) : [];
  const checks = revisiones.map((item) => item.check);
  const state = worst(checks);
  const ejemplos = ejemplosDeFactura(pago, provider, todos);
  const total = (input.qty * input.unitPrice) / 1e6;
  const cufe = form.number.trim() ? facturaDe(input).cufe : "";
  const scanning = ready && step < revisiones.length;

  useEffect(() => {
    if (step >= revisiones.length) return;
    const timer = setTimeout(() => setStep((current) => current + 1), PASO_LUPA * 1000);
    return () => clearTimeout(timer);
  }, [step, revisiones.length]);

  const escanear = () => {
    if (!reduce) setStep(0);
  };
  const set = (patch: Partial<Form>) => {
    setForm((current) => ({ ...current, ...patch }));
    setExample(null);
    // El CUFE leído es de la factura del PDF: si cambia el número, ya es otra factura.
    if (patch.number !== undefined) setLectura(null);
  };

  /** Manda el PDF a /api/factura: Claude lo lee y llena el formulario. Las revisiones siguen siendo las reglas. */
  const leerPdf = async (pdf: string, archivo: string, url: string) => {
    setLeyendo(true);
    setAvisoPdf(null);
    try {
      const response = await fetch("/api/factura", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pdf, productos: [pago.asignacion.item] }),
      });
      const body = (await response.json().catch(() => null)) as RespuestaFactura | null;
      if (!body || body.estado !== "ok") {
        const codigo = body?.estado === "error" ? body.codigo : "";
        throw new Error(
          codigo === "sin_clave"
            ? "La lectura con Claude no está disponible en este servidor: falta su clave. Puedes llenar la factura a mano."
            : body?.estado === "error"
              ? `No se pudo leer el PDF: ${body.mensaje}. Puedes llenar la factura a mano.`
              : "No se pudo leer el PDF. Puedes llenar la factura a mano.",
        );
      }
      const leida = body.data;
      const linea = leida.items.find((item) => item.productoPactado === pago.asignacion.item) ?? leida.items[0];
      setForm({
        number: leida.numero.toUpperCase(),
        date: leida.fecha || HOY,
        qty: linea ? String(Math.round(linea.cantidad)) : "",
        unitPrice: linea ? String(Math.round(linea.precioUnit)) : "",
      });
      setExample(null);
      setLectura((previous) => {
        if (previous) URL.revokeObjectURL(previous.url);
        return {
          archivo,
          url,
          modelo: body.modelo,
          ms: body.ms,
          cufe: leida.cufe,
          nitEmisor: leida.nitEmisor,
          totalImpreso: leida.totalImpreso,
          observaciones: leida.observaciones,
          lineas: leida.items.length,
        };
      });
      escanear();
    } catch (error) {
      URL.revokeObjectURL(url);
      setAvisoPdf(error instanceof Error ? error.message : "No se pudo leer el PDF. Puedes llenar la factura a mano.");
    } finally {
      setLeyendo(false);
    }
  };

  /** Un PDF de ejemplo de esta entrega; `inflado` sube 35 % el precio para ver que las reglas lo frenan. */
  const leerEjemplo = (inflado: boolean) => {
    const numero = ejemplos[0].input.number;
    const { binario, nombre } = pdfDeEjemplo({
      numero,
      cufe: facturaDe({ number: numero, date: HOY, qty: 0, unitPrice: 0 }).cufe,
      fecha: HOY,
      emisor: provider.name,
      nit: provider.nit,
      cliente: pago.buyer,
      folio: pago.entrega.folio,
      lugar: pago.municipio?.name ?? "el territorio",
      lineas: [
        {
          descripcion: pago.asignacion.item,
          cantidad: pago.entrega.qty,
          precioUnit: inflado ? Math.round((pago.asignacion.unitPrice * 1.35) / 100) * 100 : pago.asignacion.unitPrice,
        },
      ],
    });
    const url = URL.createObjectURL(new Blob([Uint8Array.from(binario, (char) => char.charCodeAt(0))], { type: "application/pdf" }));
    void leerPdf(btoa(binario), nombre, url);
  };

  const subirPdf = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_PDF) {
      setAvisoPdf("El PDF pasa de 3 MB.");
      return;
    }
    await leerPdf(bytesABase64(new Uint8Array(await file.arrayBuffer())), file.name, URL.createObjectURL(file));
  };

  // Lo que el PDF dice que suma, contra cantidad por precio: si no cuadra, hay algo que mirar antes de enviarla.
  const descuadre = lectura && lectura.totalImpreso > 0 && Math.abs(lectura.totalImpreso - input.qty * input.unitPrice) > lectura.totalImpreso * 0.01;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    setStep(99);
    registrarFactura(pago, facturaDe(input), checks, provider.name);
    onSent();
  };

  /** Cómo se marca una parte de la factura: la lupa encima, su resultado o nada todavía. */
  const marca = (part: ParteFactura): Marca => {
    if (!ready) return foco === part ? "foco" : null;
    const indexes = revisiones.flatMap((item, index) => (item.part === part ? [index] : []));
    if (scanning && indexes.includes(step)) return "lupa";
    if (foco === part && !scanning) return "foco";
    const seen = indexes.filter((index) => index < step).map((index) => revisiones[index].check);
    if (seen.length === 0) return null;
    return worst(seen) === "frenada" ? "frenada" : "girada";
  };

  const id = (name: string) => `${name}-${pago.entrega.id}`;
  const unidad = pago.asignacion.unit;
  const filas: { part: ParteFactura | null; check: Check | null }[] = ready ? revisiones : QUE_MIRA.map(() => ({ part: null, check: null }));

  return (
    <article id={`factura-${pago.entrega.folio}`} className="scroll-mt-44">
      <p className="text-[15px] text-niebla">
        <span className="num font-medium text-tinta">{pago.entrega.folio}</span> · {pago.asignacion.title}, entrega {pago.entrega.n} · {number(pago.entrega.qty)} {unidad} a{" "}
        {pesos(pago.asignacion.unitPrice)} pactados
      </p>

      {!sent ? (
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[14px] text-niebla">Para la demo, prueba con una factura</span>
          {ejemplos.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={example === item.id}
              onClick={() => {
                setForm({ number: item.input.number, date: item.input.date, qty: String(item.input.qty), unitPrice: String(item.input.unitPrice) });
                setExample(item.id);
                escanear();
              }}
              className={`${pill(example === item.id)} h-9 text-[13.5px]`}
            >
              <span className="num">{item.input.number}</span>
              <span className={example === item.id ? "text-white/70" : "text-niebla"}>{item.label}</span>
            </button>
          ))}
        </div>
      ) : null}

      {!sent ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[14px] text-niebla">O sube el PDF y Claude lo lee por ti</span>
          <label className={`${pill(false)} h-9 cursor-pointer text-[13.5px] ${leyendo ? "pointer-events-none opacity-50" : ""}`}>
            <FileUp className="size-4" aria-hidden />
            Subir un PDF
            <input
              type="file"
              accept="application/pdf"
              className="sr-only"
              disabled={leyendo}
              onChange={(event) => {
                void subirPdf(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>
          <button type="button" disabled={leyendo} onClick={() => leerEjemplo(false)} className={`${pill(false)} h-9 text-[13.5px] disabled:opacity-50`}>
            PDF de ejemplo
          </button>
          <button type="button" disabled={leyendo} onClick={() => leerEjemplo(true)} className={`${pill(false)} h-9 text-[13.5px] disabled:opacity-50`}>
            PDF con el precio inflado
          </button>
        </div>
      ) : null}
      {sent ? null : leyendo ? (
        <p role="status" className="mt-3 text-[14px] text-niebla">
          Claude está leyendo el PDF. Tarda unos segundos.
        </p>
      ) : avisoPdf ? (
        <p role="alert" className="mt-3 max-w-[52rem] text-[14px] leading-snug text-alerta">
          {avisoPdf}
        </p>
      ) : lectura ? (
        <p role="status" className="mt-3 max-w-[52rem] text-[14px] leading-snug text-niebla">
          Claude leyó{" "}
          <a href={lectura.url} target="_blank" rel="noreferrer" className="font-medium text-tinta underline underline-offset-4">
            {lectura.archivo}
          </a>{" "}
          en {(lectura.ms / 1000).toLocaleString("es-CO", { maximumFractionDigits: 1 })} segundos y llenó la factura. La lectura no decide nada: la revisan las mismas reglas.
          {lectura.lineas > 1 ? ` El PDF trae ${lectura.lineas} líneas y se tomó la de ${pago.asignacion.item.toLowerCase()}.` : ""}
          {lectura.observaciones ? ` ${lectura.observaciones}` : ""}
          {descuadre ? <span className="font-medium text-alerta"> El total impreso, {pesos(lectura.totalImpreso)}, no cuadra con cantidad por precio.</span> : null}
        </p>
      ) : null}

      <form
        onSubmit={submit}
        noValidate
        onBlur={(event) => {
          if (ready && event.target instanceof HTMLInputElement) escanear();
        }}
        className="mt-8 grid gap-12 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-24"
      >
        {/* La factura, como documento */}
        <div className={`${card} relative self-start p-7 md:p-10`}>
          <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,15rem)] sm:gap-8">
            <Parte marca={marca("emisor")}>
              <p className="text-[12.5px] font-medium text-niebla">Vende</p>
              <p className="mt-1 font-display text-[20px] leading-tight font-semibold tracking-[-0.02em] text-tinta">{provider.name}</p>
              <p className="num mt-1 text-[14px] text-niebla">NIT {provider.nit}</p>
            </Parte>
            <Parte marca={marca("numero")}>
              <label htmlFor={id("numero")} className="block text-[12.5px] font-medium text-niebla">
                Factura electrónica de venta
              </label>
              <input
                id={id("numero")}
                value={form.number}
                onChange={(event) => set({ number: event.target.value.toUpperCase() })}
                placeholder="FE-0000"
                autoComplete="off"
                disabled={sent}
                className={`${inline} mt-1.5 font-display text-[20px] font-semibold tracking-[-0.01em] uppercase`}
              />
              <label htmlFor={id("fecha")} className="mt-3 block text-[12.5px] font-medium text-niebla">
                Fecha
              </label>
              <input
                id={id("fecha")}
                type="date"
                value={form.date}
                max={HOY}
                disabled={sent}
                onChange={(event) => set({ date: event.target.value })}
                className={`${inline} mt-1 text-[14.5px]`}
              />
            </Parte>
          </div>

          <dl className="mt-7 grid gap-4 border-t border-dashed border-linea pt-6 text-[14.5px] sm:grid-cols-2">
            <div>
              <dt className="text-[12.5px] font-medium text-niebla">Cliente</dt>
              <dd className="mt-1 text-tinta">{pago.buyer}</dd>
            </div>
            <div>
              <dt className="text-[12.5px] font-medium text-niebla">Entrega</dt>
              <dd className="num mt-1 text-tinta">
                {pago.entrega.folio}
                {pago.municipio ? `, ${pago.municipio.name}` : ""}
              </dd>
            </div>
          </dl>

          <div className="mt-7 border-t border-dashed border-linea pt-6">
            <p className="text-[15.5px] font-semibold text-tinta">{pago.asignacion.item}</p>
            <div className="mt-4 grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
              <Parte marca={marca("cantidad")}>
                <label htmlFor={id("cantidad")} className="block text-[12.5px] font-medium text-niebla">
                  Cantidad ({unidad})
                </label>
                <input
                  id={id("cantidad")}
                  inputMode="numeric"
                  value={conPuntos(form.qty)}
                  onChange={(event) => set({ qty: soloDigitos(event.target.value) })}
                  disabled={sent}
                  className={`${inline} mt-1.5 text-right text-[16px]`}
                />
              </Parte>
              <Parte marca={marca("precio")}>
                <label htmlFor={id("precio")} className="block text-[12.5px] font-medium text-niebla">
                  Precio unitario
                </label>
                <div className="relative mt-1.5">
                  {sent ? null : <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[16px] text-niebla">$</span>}
                  <input
                    id={id("precio")}
                    inputMode="numeric"
                    placeholder="0"
                    value={sent ? pesos(input.unitPrice) : conPuntos(form.unitPrice)}
                    onChange={(event) => set({ unitPrice: soloDigitos(event.target.value) })}
                    disabled={sent}
                    className={`${inline} text-right text-[16px] ${sent ? "" : "pl-6"}`}
                  />
                </div>
              </Parte>
              <div className="col-span-2 py-2.5 text-right sm:col-span-1">
                <p className="text-[12.5px] font-medium text-niebla">Total</p>
                <p className="num mt-1.5 font-display text-[26px] leading-none font-semibold tracking-[-0.03em] text-tinta">{total > 0 ? money(total) : "Falta el precio"}</p>
              </div>
            </div>
          </div>

          <div className="mt-7 border-t border-dashed border-linea pt-5">
            <Parte marca={marca("cufe")}>
              <p className="text-[12.5px] font-medium text-niebla">CUFE, el código único de la factura ante la DIAN</p>
              <p className="num mt-1 font-mono text-[12.5px] break-all text-tinta">{cufe || "Sale del número de la factura, o del PDF si subes uno"}</p>
            </Parte>
          </div>

          {sent ? (
            <div className="mt-6 flex justify-end">
              <Sello state={pago.keys.datos.state === "girada" ? "girada" : "frenada"} size="lg" delay={0.15} rotate={-7}>
                {pago.keys.datos.state === "girada" ? "Datos: giró" : "Datos: frenada"}
              </Sello>
            </div>
          ) : null}
        </div>

        {/* Bajo la lupa */}
        <div aria-live="polite">
          <h3 className={blockTitle}>Bajo la lupa</h3>
          <p className="mt-2 text-[15px] leading-snug text-niebla">
            {ready
              ? "Cada revisión mira una parte de tu factura. Pasa el cursor por una para verla."
              : "Llena la factura o prueba con un ejemplo: la plataforma la revisa antes de que la envíes."}
          </p>
          <ol className="mt-7 space-y-4">
            {filas.map((item, index) => {
              const check = item.check;
              const done = check !== null && index < step;
              const now = scanning && index === step;
              return (
                <li
                  key={index}
                  onMouseEnter={() => (item.part ? setFoco(item.part) : undefined)}
                  onMouseLeave={() => setFoco(null)}
                  className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-3"
                >
                  <span className="mt-0.5 grid size-6 place-items-center">
                    {done ? (
                      <motion.span initial={reduce ? false : { scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.3, ease: easeSalida }}>
                        <StateIcon state={check.state} className="size-6" />
                      </motion.span>
                    ) : now ? (
                      <ScanSearch className="size-5 text-tinta" aria-hidden />
                    ) : (
                      <span className="size-5 rounded-full border-2 border-dashed border-linea" aria-hidden />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className={`block text-[15px] leading-snug ${done ? "text-tinta" : now ? "font-medium text-tinta" : "text-niebla"}`}>
                      {done ? check.text : now ? `Revisando: ${QUE_MIRA[index].charAt(0).toLowerCase()}${QUE_MIRA[index].slice(1)}` : QUE_MIRA[index]}
                    </span>
                    {done && check.source ? <span className="mt-0.5 block text-[13px] text-niebla">{check.source}</span> : null}
                  </span>
                </li>
              );
            })}
          </ol>

          {sent ? (
            <Resultado pago={pago} todos={todos} />
          ) : (
            <div className="mt-8 border-t border-linea pt-6">
              {ready && !scanning ? (
                <p className={`text-[15px] leading-snug ${state === "girada" ? "text-bosque-700" : "font-medium text-alerta"}`}>
                  {state === "girada" ? "Pasa todo: al enviarla gira la llave de Datos." : "Si la envías así, la llave de Datos queda frenada y la decide coordinación."}
                </p>
              ) : null}
              <button type="submit" disabled={!ready || scanning} className={`mt-5 w-full ${button({ variant: ready && state === "girada" ? "go" : "primary", size: "lg" })}`}>
                Enviar la factura
              </button>
              <p className="mt-4 text-[13px] text-niebla">
                {lectura ? "En esta demo la DIAN está simulada: el CUFE es el que trae el PDF." : "En esta demo la DIAN está simulada: el CUFE sale del número de la factura."}
              </p>
            </div>
          )}
        </div>
      </form>
    </article>
  );
}

type Marca = "lupa" | "foco" | "girada" | "frenada" | null;

const MARCA: Record<Exclude<Marca, null>, string> = {
  lupa: "bg-white ring-tinta shadow-[0_18px_40px_-24px_rgba(23,33,31,0.55)]",
  foco: "ring-tinta/40",
  girada: "ring-transparent",
  frenada: "bg-alerta-50 ring-alerta/70",
};

/** Una parte de la factura que revisa la plataforma. La lupa se posa encima; después queda su resultado. */
function Parte({ marca, children }: { marca: Marca; children: ReactNode }) {
  const result: KeyState | null = marca === "girada" || marca === "frenada" ? marca : null;
  return (
    <div
      className={`relative -mx-3 rounded-[16px] px-3 py-2.5 ring-2 ring-inset transition-[background-color,box-shadow,scale] duration-300 ${
        marca ? MARCA[marca] : "ring-transparent"
      } ${marca === "lupa" ? "lg:scale-[1.035]" : ""}`}
    >
      {marca === "lupa" ? (
        <motion.span
          layoutId="lupa"
          className="absolute top-[calc(50%-1.25rem)] -right-16 z-10 hidden size-10 place-items-center rounded-full bg-tinta text-white lg:grid"
          transition={{ duration: 0.4, ease: easeSalida }}
          aria-hidden
        >
          <ScanSearch className="size-5" />
        </motion.span>
      ) : null}
      {result ? (
        <span className="absolute -top-2 -right-2">
          <StateIcon state={result} className="size-5" />
        </span>
      ) : null}
      {children}
    </div>
  );
}

/** Lo que pasó al enviar la factura: si pasó, cuándo te pagan; si se frenó, por qué y qué sigue. */
function Resultado({ pago, todos }: { pago: Pago; todos: Pago[] }) {
  const reduce = useReducedMotion();
  const passed = pago.keys.datos.state === "girada";
  const estado = estadoDe(pago, todos);
  return (
    <motion.div
      className={`mt-8 border-t-2 pt-6 ${passed ? "border-bosque-700" : "border-alerta"}`}
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.5, duration: 0.45, ease: easeSalida }}
    >
      <p className="text-[14px] font-medium text-niebla">Enviaste la factura {pago.entrega.invoice?.number}</p>
      <p className={`mt-1 ${blockTitle}`}>{passed ? "Tu factura pasó" : "La plataforma frenó tu factura"}</p>
      <p className="mt-2 text-[16px] leading-snug text-tinta">
        {passed ? `${estado.text}.` : `${motivoFrenado(pago, todos).replace(/^./, (char) => char.toUpperCase())}.`}
      </p>
      {!passed && estado.next ? <p className="mt-2 text-[15px] text-niebla">{estado.next}</p> : null}
      <div className="mt-6 border-t border-linea pt-5">
        <KeyRow keys={pago.keys} />
      </div>
      <Link href={`/emergencias/${pago.emergencia}/pagos/${pago.entrega.folio}`} className={`mt-6 ${button({ variant: "secondary", size: "sm" })}`}>
        Ver el pago en la página pública
        <ArrowUpRight className="size-4" aria-hidden />
      </Link>
    </motion.div>
  );
}
