"use client";

// Piezas del panel de quien compra que se repiten entre páginas.

import { ArrowRight, ArrowUpRight, KeyRound, Lock, Signature } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

import { Cifra } from "@/components/base/cifra";
import { KeyDots, PhaseChip, STATE_WORD, StateIcon } from "@/components/base/llaves";
import { pagoDate } from "@/components/emergencia/pago-fila";
import { RUBRO_ICONS } from "@/components/rubro-icon";
import { usePanel } from "@/components/shell/panel-shell";
import {
  convocatoriaTitle,
  cupoParaFirmar,
  esperaFirma,
  faltaCupo,
  mejorOferta,
  otrasLlaves,
  plural,
  rubroOf,
  shortName,
  type Bolsa,
} from "@/lib/compras";
import { dateLong, dateShort, dateTiny, KEYS, money, number, pesos, percent, type KeyId, type KeyState } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";
import { firmanteDe } from "@/lib/cuentas";
import { aprobarCupo } from "@/lib/flujos";
import { button, card, chip, dot, lead, sectionTitle, type Tone } from "@/lib/ui";
import type { ConvocatoriaVista, NecesidadVista, Pago } from "@/lib/vista";

/* ---------- Enlaces ---------- */

/** Botón secundario que lleva a otra parte, con su flecha. */
export function LinkButton({ href, children, variant = "secondary" }: { href: string; children: ReactNode; variant?: "secondary" | "primary" | "go" }) {
  return (
    <Link href={href} className={button({ variant, size: "sm" })}>
      {children}
      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

/** Enlace de texto subrayado, como en la referencia. */
export const textLink = "font-medium text-tinta underline decoration-humo underline-offset-4 transition-colors hover:decoration-tinta";

/* ---------- Franjas ---------- */

export type FranjaTone = "papel" | "white" | "piedra" | "noche";

const FRANJAS: Record<FranjaTone, string> = {
  papel: "bg-papel shadow-[0_0_0_100vmax_var(--color-papel)]",
  white: "bg-white shadow-[0_0_0_100vmax_var(--color-white)]",
  piedra: "bg-piedra shadow-[0_0_0_100vmax_var(--color-piedra)]",
  noche: "bg-noche text-white shadow-[0_0_0_100vmax_var(--color-noche)]",
};

/**
 * Una franja de lado a lado dentro del panel: el fondo se extiende con una sombra recortada, así no aparece
 * barra horizontal y el contenido se queda en el ancho de lectura.
 */
export function Franja({ tone, id, children, className = "", label }: { tone: FranjaTone; id?: string; children: ReactNode; className?: string; label?: string }) {
  return (
    <section id={id} aria-labelledby={label} className={`relative [clip-path:inset(0_-100vmax)] ${FRANJAS[tone]} ${className}`}>
      {children}
    </section>
  );
}

/** Un capítulo de la página: su franja, un título que dice la idea, una frase y el contenido. */
export function Capitulo({
  tone = "papel",
  id,
  title,
  lead: leadText,
  action,
  children,
  className = "",
  rule = false,
}: {
  tone?: FranjaTone;
  /** Una raya arriba: para separar dos capítulos seguidos sobre el mismo fondo. */
  rule?: boolean;
  id: string;
  title: string;
  lead?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const dark = tone === "noche";
  return (
    <Franja tone={tone} id={id} label={`${id}-titulo`} className={`scroll-mt-16 py-16 lg:py-24 ${rule ? "border-t border-linea" : ""} ${className}`}>
      <div className="mb-10 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div className="max-w-[42rem]">
          <h2 id={`${id}-titulo`} className={dark ? sectionTitle.replace("text-tinta", "text-white") : sectionTitle}>
            {title}
          </h2>
          {leadText ? <p className={`mt-3 ${dark ? "text-[clamp(1.05rem,1.35vw,1.25rem)] leading-[1.55] text-white/65" : lead}`}>{leadText}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </Franja>
  );
}

/* ---------- Emergencia cerrada ---------- */

/** Una línea discreta: en una emergencia cerrada todo es de solo lectura. */
export function SoloLectura({ children }: { children?: ReactNode }) {
  const { emergencia, view } = usePanel();
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-y border-linea py-5 text-[15px] text-niebla">
      <span className="inline-flex items-center gap-2 font-semibold text-tinta">
        <Lock className="size-4" aria-hidden />
        Solo lectura
      </span>
      <span>
        {emergencia.name} cerró{emergencia.end ? ` el ${dateLong(emergencia.end)}` : ""}. Ya no se firma, ni se publica, ni se asigna.
      </span>
      {children ?? (
        <Link href={`/emergencias/${emergencia.id}/calificacion`} className={textLink}>
          Ver su calificación: {view.calificacion.nota.toLocaleString("es-CO")} de 5
        </Link>
      )}
    </div>
  );
}

/* ---------- Tu saldo ---------- */

const HATCH = "bg-[repeating-linear-gradient(135deg,var(--color-humo)_0_4px,transparent_4px_8px)]";

/** De lo que manejas: cuánto giró, cuánto espera, cuánto se frenó, cuánto está en convocatoria y cuánto queda libre. */
export function SaldoBar({ bolsa, className = "", wide = false }: { bolsa: Bolsa; className?: string; wide?: boolean }) {
  const reduce = useReducedMotion();
  const total = Math.max(bolsa.manages, bolsa.assigned + Math.max(bolsa.balance, 0), 1);
  const parts: { id: string; label: string; value: number; tone: Tone; bar: string }[] = [
    { id: "girado", label: "Girado", value: bolsa.paid, tone: "ok", bar: "bg-bosque-700" },
    { id: "espera", label: "Espera una llave", value: bolsa.espera, tone: "espera", bar: "bg-maiz-400" },
    { id: "frenado", label: "Frenado", value: bolsa.frenado, tone: "alerta", bar: "bg-alerta" },
    { id: "convocatoria", label: "En convocatoria", value: bolsa.enConvocatoria, tone: "neutral", bar: `${HATCH} bg-piedra` },
    { id: "libre", label: "Libre para comprar", value: bolsa.libre, tone: "neutral", bar: "bg-piedra" },
  ];
  const shown = parts.filter((part) => part.value > 0.05 || part.id === "libre");
  return (
    <div className={className}>
      <div
        className={`flex w-full overflow-hidden bg-piedra ${wide ? "h-12 rounded-[16px]" : "h-4 rounded-full"}`}
        role="img"
        aria-label={shown.map((part) => `${part.label}: ${money(part.value)}`).join(", ")}
      >
        {shown.map((part, index) => (
          <motion.span
            key={part.id}
            className={`h-full ${part.bar} ${index > 0 ? "border-l-2 border-papel" : ""}`}
            initial={false}
            animate={{ width: `${(part.value / total) * 100}%` }}
            transition={reduce ? { duration: 0 } : { duration: 0.9, ease: easeSalida }}
          />
        ))}
      </div>
      <dl className={`grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 ${wide ? "mt-6 md:grid-cols-5" : "mt-5"}`}>
        {shown.map((part) => (
          <div key={part.id}>
            <dt className="flex items-center gap-2 text-[13.5px] font-medium text-niebla">
              <span
                className={`size-2.5 rounded-full ${part.id === "convocatoria" ? `${HATCH} ring-1 ring-humo ring-inset` : part.id === "libre" ? "bg-piedra ring-1 ring-humo ring-inset" : dot[part.tone]}`}
                aria-hidden
              />
              {part.label}
            </dt>
            <dd className={`num mt-1 font-display font-semibold tracking-[-0.02em] text-tinta ${wide ? "text-[24px]" : "text-[20px]"}`}>{money(part.value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** La cifra del saldo: va al lado del título de la página. */
export function SaldoAside({ bolsa }: { bolsa: Bolsa }) {
  const { emergencia } = usePanel();
  const closed = emergencia.status === "cerrada";
  const entrusted = bolsa.manages - bolsa.aportado;
  const note =
    Math.abs(entrusted) > 0.05
      ? `De ${money(bolsa.manages)} que manejas: tu aporte y lo que te confiaron`
      : `De los ${money(bolsa.manages)} que aportaste`;
  return (
    <div className="lg:min-w-[22rem]">
      <Cifra size="xl" label={closed ? "Quedó sin asignar" : "Tu saldo para comprar"} value={bolsa.balance} note={note} />
    </div>
  );
}

/* ---------- Firmar el cupo ---------- */

const SLOT_STYLE: Record<KeyState, string> = {
  girada: "bg-bosque-700 text-white",
  espera: "bg-maiz-100 text-maiz-800",
  frenada: "bg-alerta text-white",
};

/**
 * Una llave en su cerradura: horizontal mientras espera, gira un cuarto de vuelta cuando la giran. Solo se mueve
 * cuando cambia (al firmar, al publicar), no al cargar la página.
 */
export function LlaveSlot({ state, size = "lg", dark = false, from }: { state: KeyState; size?: "md" | "lg"; dark?: boolean; from?: KeyState }) {
  const reduce = useReducedMotion();
  // `from`: el estado en que estaba antes de una acción. Se muestra un instante y luego la llave gira a la vista.
  const [armed, setArmed] = useState(Boolean(from && from !== state && !reduce));
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 450);
    return () => clearTimeout(timer);
  }, [armed]);
  const shown = armed && from ? from : state;
  const box = size === "lg" ? "size-16" : "size-11";
  return (
    <span className={`relative grid shrink-0 place-items-center rounded-full transition-colors duration-700 ${box} ${SLOT_STYLE[shown]} ${dark && shown === "espera" ? "ring-1 ring-white/20" : ""}`} aria-hidden>
      <motion.span
        className="grid place-items-center"
        initial={false}
        animate={shown === "girada" ? { rotate: -90, scale: [1, 1.18, 1] } : shown === "frenada" ? { rotate: 0, x: [0, -4, 4, -3, 3, 0] } : { rotate: 0 }}
        transition={reduce ? { duration: 0 } : { duration: 0.8, ease: easeSalida }}
      >
        <KeyRound className={size === "lg" ? "size-7" : "size-5"} strokeWidth={2.2} />
      </motion.span>
    </span>
  );
}

/** Las tres llaves de un pago, grandes, con lo que pasó en cada una. */
function Cerradura({ pago, notes }: { pago: Pago; notes: Record<KeyId, string> }) {
  return (
    <ol className="grid gap-5 sm:grid-cols-3 sm:gap-4">
      {KEYS.map((key) => {
        const state = pago.keys[key.id].state;
        return (
          <li key={key.id} className="flex items-center gap-4 sm:flex-col sm:items-start sm:gap-3">
            <LlaveSlot state={state} />
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold text-tinta">
                {key.name}
                <span className={`font-normal ${state === "frenada" ? "text-alerta" : "text-niebla"}`}>, {STATE_WORD[state].toLowerCase()}</span>
              </span>
              <span className="mt-0.5 block text-[13.5px] leading-snug text-niebla">{notes[key.id]}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Un pago que espera la firma de quien compra. Muestra sus tres llaves; al firmar, la de Cupo gira a la vista y,
 * si ya giraron las otras dos, el pago sale. La tarjeta se queda con la confirmación.
 */
export function FirmaCupo({ pago, signed, onSigned }: { pago: Pago; signed: boolean; onSigned: (id: string) => void }) {
  const { account, view, emergencia } = usePanel();
  const reduce = useReducedMotion();
  const cupo = cupoParaFirmar(view, pago);
  const readOnly = emergencia.status === "cerrada";
  const [datos, recibido] = otrasLlaves(pago);
  const paid = pago.phase === "pagada";
  // Firma el ordenador del gasto, nunca la cuenta que eligió la oferta.
  const propia = Boolean(pago.asignacion.assignedBy) && pago.asignacion.assignedBy === account.name;
  const firmante = firmanteDe(pago.asignacion.buyer);
  const can = cupo.state === "girada" && !readOnly && !signed && Boolean(account.firma) && !propia;
  // La cuenta que no puede firmar lo intentó: la regla la frena y queda en la bitácora.
  const [negado, setNegado] = useState(false);
  const { assignedBy, justificacion, convocatoria } = pago.asignacion;
  const notes: Record<KeyId, string> = {
    cupo: signed ? `Firmaste hoy. ${cupo.text.split(":")[0]}` : account.firma ? "Falta tu firma" : "Falta la firma del ordenador del gasto",
    datos: datos.text,
    recibido: recibido.text,
  };
  return (
    <article className={`${card} grid gap-x-12 gap-y-9 p-8 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.5fr)] lg:p-11`}>
      <div className="min-w-0">
        <Link href={`/emergencias/${pago.emergencia}/pagos/${pago.entrega.folio}`} className="num text-[13px] font-medium text-niebla hover:text-tinta">
          {pago.entrega.folio}
        </Link>
        <p className="num mt-4 font-display text-[52px] leading-none font-semibold tracking-[-0.045em] text-tinta">{money(pago.entrega.amount)}</p>
        <p className="mt-3 text-[16px] font-semibold text-tinta">
          {pago.asignacion.title}
          <span className="font-normal text-niebla">, entrega {pago.entrega.n}</span>
        </p>
        <p className="mt-0.5 text-[14.5px] text-niebla">
          {number(pago.entrega.qty)} {pago.asignacion.unit} de {pago.provider?.name ?? "el proveedor"}
        </p>
      </div>
      <div className="min-w-0">
        <Cerradura pago={pago} notes={notes} />
        {!signed && assignedBy ? (
          <div className={`mt-8 rounded-[20px] px-6 py-5 ${justificacion ? "bg-maiz-50" : "bg-piedra"}`}>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[15px] font-semibold text-tinta">
              Antes de firmar
              <span className={chip(justificacion ? "espera" : "ok")}>{justificacion ? "Asignada con justificación" : "Sin alertas en la mesa de ofertas"}</span>
            </p>
            <p className="mt-2 text-[14.5px] leading-relaxed text-tinta">La oferta la eligió {assignedBy}, que no puede firmar este cupo.</p>
            {justificacion ? (
              <>
                <ul className="mt-3 space-y-1.5 text-[14.5px] leading-snug text-maiz-800">
                  {justificacion.razones.map((razon) => (
                    <li key={razon} className="flex gap-2.5">
                      <span className={`mt-[7px] size-1.5 shrink-0 rounded-full ${dot.espera}`} aria-hidden />
                      {razon}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-[14.5px] leading-relaxed text-tinta">
                  <span className="text-niebla">La razón que dejó escrita: </span>«{justificacion.motivo}»
                </p>
              </>
            ) : null}
            {convocatoria ? (
              <Link href={`/compras/convocatorias?convocatoria=${convocatoria}`} className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-semibold text-tinta underline decoration-humo underline-offset-4 hover:decoration-tinta">
                Ver las ofertas que se compararon
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            ) : null}
          </div>
        ) : null}
        <div className="mt-9 flex flex-wrap items-center justify-between gap-x-8 gap-y-5 border-t border-linea pt-7">
          <AnimatePresence mode="wait" initial={false}>
            {signed ? (
              <motion.div
                key="hecho"
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.45, ease: easeSalida }}
                className="flex min-w-0 flex-[1_1_18rem] items-start gap-3"
                role="status"
              >
                <StateIcon state="girada" className="mt-0.5 size-6" />
                <span className="min-w-0">
                  <span className="block text-[16px] font-semibold text-bosque-800">Firmaste el cupo del pago {pago.entrega.folio}</span>
                  <span className="block text-[14.5px] text-niebla">
                    {paid
                      ? `Giraron las tres llaves: salió el pago de ${money(pago.entrega.amount)} a ${shortName(pago.provider?.name ?? "el proveedor")}.`
                      : "La llave de Cupo giró. El pago sale cuando giren las otras dos."}
                  </span>
                </span>
              </motion.div>
            ) : (
              <motion.div key="antes" exit={reduce ? undefined : { opacity: 0, y: -8 }} transition={{ duration: 0.25 }} className="flex min-w-0 flex-[1_1_18rem] items-start gap-3">
                <StateIcon state={cupo.state} className="mt-0.5 size-6" />
                <span className="min-w-0">
                  <span className="block text-[15px] leading-snug text-tinta">{cupo.text}</span>
                  <span className="block text-[13px] text-niebla">{cupo.source}</span>
                </span>
              </motion.div>
            )}
          </AnimatePresence>
          {signed ? (
            <Link href={`/emergencias/${pago.emergencia}/pagos/${pago.entrega.folio}`} className={button({ variant: "secondary", size: "md" })}>
              Ver el pago
              <ArrowUpRight className="size-4" aria-hidden />
            </Link>
          ) : !account.firma || propia ? (
            <div className="max-w-[24rem]">
              {negado ? (
                <p className="text-[14px] leading-snug font-medium text-alerta" role="alert">
                  No se permitió: {propia ? "quien asigna no aprueba" : "esta cuenta compra, no firma"}. El intento quedó en la bitácora. Este cupo lo firma{" "}
                  {firmante ? firmante.name : "el ordenador del gasto"}.
                </p>
              ) : (
                <>
                  <p className="text-[14px] leading-snug text-niebla">
                    Quien asigna no aprueba. Este cupo lo firma otra cuenta, {firmante ? firmante.name : "el ordenador del gasto"}: entra con ella para firmarlo.
                  </p>
                  {readOnly ? null : (
                    <button type="button" onClick={() => setNegado(!aprobarCupo(pago, account))} className={`${button({ variant: "secondary", size: "sm" })} mt-3`}>
                      Intentar firmar con esta cuenta
                    </button>
                  )}
                </>
              )}
            </div>
          ) : (
            <button
              type="button"
              disabled={!can}
              onClick={() => {
                if (aprobarCupo(pago, account)) onSigned(pago.entrega.id);
              }}
              className={button({ variant: "go", size: "lg" })}
            >
              <Signature className="size-5" aria-hidden />
              Firmar el cupo
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

/** Los pagos que esperan tu firma, y los que acabas de firmar (`signed`: ids de entregas), que se quedan a la vista. */
export function Firmas({ pagos, signed, onSigned }: { pagos: Pago[]; signed: string[]; onSigned: (id: string) => void }) {
  const { view } = usePanel();
  const done = signed.flatMap((id) => view.pagos.filter((pago) => pago.entrega.id === id && !esperaFirma(pago)));
  const shown = [...done, ...pagos.filter((pago) => !signed.includes(pago.entrega.id))];
  return (
    <div className="space-y-5">
      {shown.map((pago) => (
        <FirmaCupo key={pago.entrega.id} pago={pago} signed={signed.includes(pago.entrega.id)} onSigned={onSigned} />
      ))}
    </div>
  );
}

/** Lo que firmaste en esta visita, para seguir mostrando la confirmación cuando el pago ya salió de la lista. */
export function useFirmados() {
  const [signed, setSigned] = useState<string[]>([]);
  return [signed, (id: string) => setSigned((current) => [...current, id])] as const;
}

/* ---------- El código de la junta ---------- */

/** El código que se le dio a la junta (seis números; cuatro en los datos de ejemplo). Solo se muestra en el panel de quien compra. */
export function CodigoJunta({ code, className = "" }: { code: string; className?: string }) {
  return (
    <span className={`inline-flex flex-col ${className}`}>
      <span className="num inline-flex h-11 items-center rounded-2xl bg-piedra px-4 font-display text-[22px] font-semibold tracking-[0.18em] text-tinta" aria-label={`Código ${code.split("").join(" ")}`}>
        {code}
      </span>
    </span>
  );
}

/** Una entrega que espera a la junta, con el código que la junta tiene. */
export function JuntaFila({ pago }: { pago: Pago }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8 gap-y-3 py-6 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_8rem_9rem] md:px-3">
      <span className="min-w-0">
        <Link href={`/emergencias/${pago.emergencia}/pagos/${pago.entrega.folio}`} className="block truncate text-[16px] font-semibold text-tinta hover:underline">
          {pago.asignacion.title}
          <span className="font-normal text-niebla">, entrega {pago.entrega.n}</span>
        </Link>
        <span className="block truncate text-[14px] text-niebla">
          {number(pago.entrega.qty)} {pago.asignacion.unit} de {pago.provider?.name ?? "el proveedor"}
        </span>
      </span>
      <span className="col-span-2 min-w-0 text-[14.5px] leading-snug text-niebla md:col-span-1">
        <span className="block text-tinta">Junta de {pago.municipio?.name ?? "la comunidad"}</span>
        <span className="block">{pago.entrega.invoice ? `Factura ${pago.entrega.invoice.number} lista desde el ${dateShort(pago.entrega.invoice.date)}` : "Factura lista"}</span>
      </span>
      <span className="num text-right font-display text-[18px] font-semibold tracking-[-0.02em] text-tinta md:text-right">{money(pago.entrega.amount)}</span>
      <span className="flex justify-end">{pago.entrega.code ? <CodigoJunta code={pago.entrega.code} /> : null}</span>
    </li>
  );
}

/* ---------- Pagos ---------- */

/** Un pago tuyo: como en la página pública, más el código que le diste a la junta si todavía no confirma. */
export function MiPagoFila({ pago }: { pago: Pago }) {
  const { account } = usePanel();
  const date = pagoDate(pago);
  const showCode = pago.entrega.code && pago.keys.recibido.state === "espera" && !pago.rejected;
  return (
    <li>
      <Link
        href={`/emergencias/${pago.emergencia}/pagos/${pago.entrega.folio}`}
        className="group grid grid-cols-[5rem_minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 py-5 transition-colors hover:bg-white/70 lg:grid-cols-[5rem_minmax(0,1.6fr)_minmax(0,1fr)_6rem_7.5rem_5.5rem_7.5rem] lg:px-3"
      >
        <span className="num text-[14px] text-niebla">{date ? dateTiny(date) : ""}</span>
        <span className="min-w-0">
          <span className="block truncate text-[16px] font-semibold text-tinta">
            {pago.asignacion.title}
            <span className="font-normal text-niebla">, entrega {pago.entrega.n}</span>
          </span>
          <span className="block truncate text-[14px] text-niebla">
            <span className="num">{pago.entrega.folio}</span> con {number(pago.entrega.qty)} {pago.asignacion.unit}
          </span>
          {/* Sin la columna del código (celular y tablet), el código va debajo del pago */}
          {showCode ? (
            <span className="num mt-2 inline-block rounded-lg bg-piedra px-2 py-1 font-display text-[15px] font-semibold tracking-[0.14em] text-tinta lg:hidden" aria-label={`Código de la junta ${pago.entrega.code}`}>
              {pago.entrega.code}
            </span>
          ) : null}
        </span>
        <span className="hidden min-w-0 truncate text-[14.5px] text-niebla lg:block">{pago.provider?.name ?? "Sin proveedor"}</span>
        <span className="hidden lg:block">
          {showCode ? (
            <span className="num rounded-lg bg-piedra px-2 py-1 font-display text-[15px] font-semibold tracking-[0.14em] text-tinta" aria-label={`Código de la junta ${pago.entrega.code}`}>
              {pago.entrega.code}
            </span>
          ) : null}
        </span>
        <span className="num text-right font-display text-[18px] font-semibold tracking-[-0.02em] text-tinta">{money(pago.entrega.amount)}</span>
        <span className="hidden justify-center lg:flex">
          <KeyDots keys={pago.keys} />
        </span>
        <span className="hidden items-center justify-end gap-2 lg:flex">
          {esperaFirma(pago) ? <span className={chip("espera")}>{account.firma ? "Tu firma" : "Espera la firma"}</span> : <PhaseChip phase={pago.phase} rejected={pago.rejected} />}
          <ArrowUpRight className="size-4 text-humo transition-colors group-hover:text-tinta" aria-hidden />
        </span>
      </Link>
    </li>
  );
}

export function MiPagoFilaHead() {
  return (
    <div className="hidden grid-cols-[5rem_minmax(0,1.6fr)_minmax(0,1fr)_6rem_7.5rem_5.5rem_7.5rem] gap-x-6 px-3 pb-3 text-[13px] font-medium text-niebla lg:grid">
      <span>Fecha</span>
      <span>Qué compraste</span>
      <span>Proveedor</span>
      <span>Código junta</span>
      <span className="text-right">Monto</span>
      <span className="text-center">Llaves</span>
      <span className="text-right">Estado</span>
    </div>
  );
}

/* ---------- Convocatorias ---------- */

/** En qué va una convocatoria, en una etiqueta. */
export function ConvocatoriaChip({ convocatoria }: { convocatoria: ConvocatoriaVista }) {
  const { view } = usePanel();
  if (convocatoria.status === "asignada") return <span className={chip("ok")}>Asignada</span>;
  if (faltaCupo(view, convocatoria) > 0) {
    return <span className={chip("alerta")}>Sin cupo en {rubroOf(view, convocatoria.rubro)?.name.toLowerCase()}</span>;
  }
  if (convocatoria.ofertas.length === 0) return <span className={chip("neutral")}>Sin ofertas</span>;
  return <span className={chip("espera")}>{plural(convocatoria.ofertas.length, "oferta por revisar", "ofertas por revisar")}</span>;
}

/** Una convocatoria en una lista: lleva a sus ofertas. */
export function ConvocatoriaFila({ convocatoria }: { convocatoria: ConvocatoriaVista }) {
  const { view } = usePanel();
  const Icon = convocatoria.rubro ? RUBRO_ICONS[convocatoria.rubro] : RUBRO_ICONS.agua;
  const best = mejorOferta(convocatoria);
  const asignacion = view.asignaciones.find((item) => item.convocatoria === convocatoria.id);
  const assignedTo = asignacion ? view.pagos.find((pago) => pago.asignacion.id === asignacion.id)?.provider?.name : undefined;
  const rubro = rubroOf(view, convocatoria.rubro);
  return (
    <li>
      <Link
        href={`/compras/convocatorias?convocatoria=${convocatoria.id}`}
        className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 py-5 transition-colors hover:bg-white/70 md:grid-cols-[auto_minmax(0,1.3fr)_minmax(0,1fr)_7rem_13rem] md:px-3"
      >
        <span className="grid size-11 place-items-center rounded-2xl bg-tinta/[0.06] text-tinta" aria-hidden>
          <Icon className="size-5" strokeWidth={1.8} />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[16px] font-semibold text-tinta">{convocatoriaTitle(convocatoria)}</span>
          <span className="block truncate text-[14px] text-niebla">
            {rubro?.name ?? "Sin rubro"}.{" "}
            {convocatoria.status === "abierta" ? `Recibe ofertas hasta el ${dateShort(convocatoria.closes)}` : `Publicada el ${dateShort(convocatoria.opened)}`}
          </span>
        </span>
        <span className="col-span-3 min-w-0 text-[14.5px] text-niebla md:col-span-1">
          {convocatoria.status === "asignada" && asignacion ? (
            <>
              A {assignedTo ?? "un proveedor"}, <span className="num text-tinta">{pesos(asignacion.unitPrice)}</span> por unidad
            </>
          ) : best ? (
            <>
              Mejor oferta: <span className="num text-tinta">{pesos(best.unitPrice)}</span>
              {Math.abs(best.diff) >= 0.01 ? `, ${percent(Math.abs(best.diff), 1)} % ${best.diff > 0 ? "sobre" : "bajo"} la referencia` : ", igual a la referencia"}
            </>
          ) : convocatoria.ofertas.length > 0 ? (
            "Ninguna oferta pasa las revisiones"
          ) : (
            "Nadie se ha postulado todavía"
          )}
        </span>
        <span className="num hidden text-right font-display text-[18px] font-semibold tracking-[-0.02em] text-tinta md:block">
          {money(best?.amount ?? convocatoria.estimate)}
        </span>
        <span className="hidden items-center justify-end gap-2 md:flex">
          <ConvocatoriaChip convocatoria={convocatoria} />
          <ArrowRight className="size-4 text-humo transition-colors group-hover:text-tinta" aria-hidden />
        </span>
      </Link>
    </li>
  );
}

/* ---------- Necesidades ---------- */

/** Una necesidad que se podría comprar: cuánto falta y si su rubro tiene cupo. Lleva a publicar la convocatoria. */
export function NecesidadCompra({ necesidad, href }: { necesidad: NecesidadVista; href?: string }) {
  const { view } = usePanel();
  const Icon = RUBRO_ICONS[necesidad.rubro];
  const rubro = rubroOf(view, necesidad.rubro);
  const covered = Math.min(necesidad.covered, necesidad.qty);
  const open = Math.min(necesidad.open, necesidad.qty - covered);
  const content = (
    <>
      <span className="grid size-11 place-items-center rounded-2xl bg-tinta/[0.06] text-tinta" aria-hidden>
        <Icon className="size-5" strokeWidth={1.8} />
      </span>
      <span className="min-w-0">
        <span className="block text-[16px] font-semibold text-tinta">
          {rubro?.name ?? necesidad.rubro}
          <span className="font-normal text-niebla"> en {necesidad.municipioName}</span>
        </span>
        <span className="block text-[14px] text-niebla">
          {number(necesidad.qty)} {necesidad.unit} para {number(necesidad.families)} familias
        </span>
      </span>
      <span className="col-span-2 md:col-span-1">
        <span className="flex h-2.5 w-full overflow-hidden rounded-full bg-tinta/10" aria-hidden>
          <span className="h-full bg-tinta" style={{ width: `${(covered / necesidad.qty) * 100}%` }} />
          <span className={`h-full ${HATCH}`} style={{ width: `${(open / necesidad.qty) * 100}%` }} />
        </span>
        <span className="mt-2 block text-[13.5px] text-niebla">
          {percent(covered, necesidad.qty)} % asignado{open > 0 ? `, ${number(open)} en convocatoria` : ""}
        </span>
      </span>
      <span className="col-span-2 md:col-span-1 md:text-right">
        <span className="block text-[14.5px] text-tinta">
          <span className="num font-semibold">{number(necesidad.pending)}</span> sin cubrir
        </span>
        <span className={`block text-[13px] ${rubro?.blocked ? "text-alerta" : "text-niebla"}`}>
          {rubro?.blocked ? `${rubro.name} sin cupo` : `${money(rubro?.free ?? 0)} libres en el rubro`}
        </span>
      </span>
      {href ? <ArrowRight className="hidden size-4 text-humo transition-colors group-hover:text-tinta md:block" aria-hidden /> : <span className="hidden md:block" />}
    </>
  );
  const grid =
    "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-6 gap-y-3 py-5 md:grid-cols-[auto_minmax(0,1.2fr)_minmax(0,1fr)_11rem_1rem] md:px-3";
  return (
    <li>
      {href ? (
        <Link href={href} className={`group ${grid} transition-colors hover:bg-white/70`}>
          {content}
        </Link>
      ) : (
        <div className={grid}>{content}</div>
      )}
    </li>
  );
}
