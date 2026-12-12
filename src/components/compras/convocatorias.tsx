"use client";

import { ArrowLeft, ArrowUpRight, Gavel } from "lucide-react";
import { motion, useInView, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { StateIcon } from "@/components/base/llaves";
import { Empty, PageIntro } from "@/components/base/seccion";
import { usePanel } from "@/components/shell/panel-shell";
import {
  bolsaDe,
  convocatoriaTitle,
  emergenciaDeConvocatoria,
  faltaCupo,
  mejorOferta,
  misConvocatorias,
  plural,
  revisarAsignacion,
  rubroOf,
  shortName,
} from "@/lib/compras";
import { isEmergenciaId } from "@/lib/datos";
import { setEmergencia } from "@/lib/demo";
import { asignarOferta, useSession } from "@/lib/flujos";
import { dateShort, KEYS, money, number, percent, pesos, type Check } from "@/lib/llaves";
import { firmanteDe } from "@/lib/cuentas";
import { alertasDeMesa, MIN_JUSTIFICACION, razonesParaJustificar } from "@/lib/motor/mesa";
import { FUENTE_BASE } from "@/lib/motor/precios";
import { easeSalida } from "@/lib/motion";
import { worst } from "@/lib/revisiones";
import { button, chip, fieldLabel, rows } from "@/lib/ui";
import type { ConvocatoriaVista, OfertaVista } from "@/lib/vista";

import { Capitulo, ConvocatoriaFila, Franja, LinkButton, LlaveSlot, SoloLectura, textLink } from "./partes";

/** Tus convocatorias; con `?convocatoria={id}` abre una con sus ofertas. */
export function Convocatorias() {
  const params = useSearchParams();
  const id = params.get("convocatoria");
  const publicada = params.get("publicada") === "1";
  const { account, view } = usePanel();
  const { demo } = useSession();
  const target = id ? emergenciaDeConvocatoria(id, demo.convocatorias) : undefined;
  const switching = Boolean(target && target !== view.emergencia.id && isEmergenciaId(target) && account.emergencias.includes(target));

  // Un enlace puede traer una convocatoria de otra emergencia: el panel se pasa a esa emergencia.
  useEffect(() => {
    if (switching && target && isEmergenciaId(target)) setEmergencia(target);
  }, [switching, target]);

  if (switching) return <div className="min-h-[60svh]" />;
  const convocatoria = id ? view.convocatorias.find((item) => item.id === id) : undefined;
  if (convocatoria) return <Detalle key={convocatoria.id} convocatoria={convocatoria} publicada={publicada} />;
  return <Lista missing={Boolean(id)} />;
}

/* ---------- La lista ---------- */

function Lista({ missing }: { missing: boolean }) {
  const { account, view, emergencia } = usePanel();
  const mine = misConvocatorias(view, account.actor ?? "");
  const abiertas = mine.filter((item) => item.status === "abierta").sort((a, b) => b.ofertas.length - a.ofertas.length);
  const asignadas = mine.filter((item) => item.status === "asignada");
  const closed = emergencia.status === "cerrada";
  // El ordenador del gasto puede mirar qué se comparó, pero no publica ni asigna.
  const soloVer = closed || Boolean(account.firma);
  return (
    <>
      <PageIntro
        title={account.firma ? "Lo que publicó tu entidad y quién se postuló" : "Lo que publicaste y quién se postuló"}
        lead={
          account.firma
            ? "Aquí ves qué ofertas se compararon antes de cada asignación. Esta cuenta no publica ni asigna: firma el cupo."
            : "Compara las ofertas de cada convocatoria y asigna la mejor. Al asignar se crean los pagos, cada uno con su folio común."
        }
        aside={soloVer ? undefined : <LinkButton href="/compras/comprar" variant="primary">Publicar una convocatoria</LinkButton>}
      />
      {closed ? <SoloLectura /> : null}
      {missing ? (
        <p className="mb-10 rounded-[20px] bg-piedra px-6 py-4 text-[15px] text-tinta" role="status">
          Esa convocatoria no está en {emergencia.name.toLowerCase()}. Elige una de la lista o cambia de emergencia arriba.
        </p>
      ) : null}

      {mine.length === 0 ? (
        <div className="border-t border-linea py-16">
          <Empty
            title={`No tienes convocatorias en ${emergencia.name.charAt(0).toLowerCase()}${emergencia.name.slice(1)}`}
            action={soloVer ? undefined : <LinkButton href="/compras/comprar" variant="primary">Publicar una convocatoria</LinkButton>}
          >
            {closed
              ? "Esta emergencia ya cerró y no tiene convocatorias abiertas."
              : account.firma
                ? "Cuando la cuenta de compras de tu entidad publique una, aparece aquí."
                : "Elige algo que falte en el territorio y publica lo que vas a comprar."}
          </Empty>
        </div>
      ) : null}

      {abiertas.length > 0 ? (
        <Capitulo
          tone="piedra"
          id="abiertas"
          title={account.firma ? "Abiertas" : "Esperan tu decisión"}
          lead={account.firma ? "Abiertas y recibiendo ofertas. Las compara y las asigna la cuenta de compras." : "Abiertas y recibiendo ofertas. Ábrelas para comparar precios y asignar."}
        >
          <ul className={rows}>
            {abiertas.map((item) => (
              <ConvocatoriaFila key={item.id} convocatoria={item} />
            ))}
          </ul>
        </Capitulo>
      ) : null}

      {asignadas.length > 0 ? (
        <Capitulo tone="white" id="asignadas" title="Ya asignadas" lead="Cada una ya tiene sus pagos con folio común y su código para la junta.">
          <ul className={rows}>
            {asignadas.map((item) => (
              <ConvocatoriaFila key={item.id} convocatoria={item} />
            ))}
          </ul>
        </Capitulo>
      ) : null}
    </>
  );
}

/* ---------- Una convocatoria ---------- */

function Hecho({ title, children, action, dark = false }: { title: string; children: ReactNode; action?: ReactNode; dark?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: easeSalida }}
      className={`flex flex-wrap items-center gap-x-6 gap-y-4 rounded-[24px] px-8 py-6 ${dark ? "bg-white/10" : "bg-bosque-50"}`}
      role="status"
    >
      <StateIcon state="girada" className="size-9" />
      <div className="min-w-0 flex-1">
        <p className={`text-[17px] font-semibold ${dark ? "text-white" : "text-bosque-800"}`}>{title}</p>
        <p className={`mt-0.5 max-w-[46rem] text-[15px] leading-snug ${dark ? "text-white/70" : "text-tinta"}`}>{children}</p>
      </div>
      {action}
    </motion.div>
  );
}

function Detalle({ convocatoria, publicada }: { convocatoria: ConvocatoriaVista; publicada: boolean }) {
  const { account, view, emergencia } = usePanel();
  const [just, setJust] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const actor = account.actor ?? "";
  const bolsa = bolsaDe(view, actor);
  const rubro = rubroOf(view, convocatoria.rubro);
  const mine = convocatoria.buyer === actor;
  const closed = emergencia.status === "cerrada";
  // El ordenador del gasto firma, no asigna: las dos cosas nunca las hace la misma cuenta.
  const canAct = mine && !closed && convocatoria.status === "abierta" && !account.firma;
  const best = mejorOferta(convocatoria);
  const missingCupo = convocatoria.status === "abierta" ? faltaCupo(view, convocatoria) : 0;
  const asignacion = view.asignaciones.find((item) => item.convocatoria === convocatoria.id);
  const municipio = convocatoria.necesidadVista?.municipioName ?? "el municipio";
  const pagos = asignacion ? view.pagos.filter((pago) => pago.asignacion.id === asignacion.id) : [];
  const winner = shortName(pagos[0]?.provider?.name ?? "un proveedor");

  const asignar = (oferta: OfertaVista, motivo?: string) => {
    setError(null);
    const result = asignarOferta(view, convocatoria, oferta, account.name, motivo);
    if (!result) {
      setError("No se pudo asignar: la convocatoria no tiene una necesidad o un rubro reconocido. Revisa la necesidad en el territorio.");
      return;
    }
    setJust(oferta.supplier?.name ?? "el proveedor");
  };

  // Después de asignar, lleva a la confirmación con los folios y los códigos.
  useEffect(() => {
    if (just) document.getElementById("asignada")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [just]);

  const valid = convocatoria.ofertas.filter((item) => item.state === "girada").length;

  return (
    <>
      <div className="pt-10">
        <Link href="/compras/convocatorias" className="inline-flex items-center gap-2 text-[14.5px] font-medium text-niebla transition-colors hover:text-tinta">
          <ArrowLeft className="size-4" aria-hidden />
          Todas tus convocatorias
        </Link>
      </div>

      <PageIntro
        title={convocatoriaTitle(convocatoria)}
        lead={`${convocatoria.item}, para ${rubro?.name.toLowerCase() ?? "el rubro"}. ${convocatoria.status === "abierta" ? `Recibe ofertas del ${dateShort(convocatoria.opened)} al ${dateShort(convocatoria.closes)}` : `Publicada el ${dateShort(convocatoria.opened)}`}.${mine ? "" : ` La publicó ${convocatoria.buyerName}.`}`}
      >
        <dl className="mt-2 grid max-w-[40rem] grid-cols-3 gap-8 border-t border-linea pt-7">
          <div>
            <dt className="text-[14px] font-medium text-niebla">Precio de referencia</dt>
            <dd className="num mt-2 font-display text-[28px] leading-none font-semibold tracking-[-0.03em] text-tinta">{pesos(convocatoria.refPrice)}</dd>
            <dd className="mt-1.5 text-[13px] text-niebla">por unidad{convocatoria.ref.origen === "base" ? `, techo ${pesos(convocatoria.ref.techo)}` : ""}</dd>
          </div>
          <div>
            <dt className="text-[14px] font-medium text-niebla">Costaría unos</dt>
            <dd className="num mt-2 font-display text-[28px] leading-none font-semibold tracking-[-0.03em] text-tinta">{money(convocatoria.estimate)}</dd>
            <dd className="mt-1.5 text-[13px] text-niebla">a ese precio</dd>
          </div>
          <div>
            <dt className="text-[14px] font-medium text-niebla">Ofertas</dt>
            <dd className="num mt-2 font-display text-[28px] leading-none font-semibold tracking-[-0.03em] text-tinta">{number(convocatoria.ofertas.length)}</dd>
            <dd className="mt-1.5 text-[13px] text-niebla">
              {convocatoria.ofertas.length === 0 ? "todavía" : valid > 0 ? `${plural(valid, "pasa", "pasan")} las revisiones` : "ninguna pasa las revisiones"}
            </dd>
          </div>
        </dl>
      </PageIntro>

      {closed ? <SoloLectura /> : null}

      {publicada && convocatoria.status === "abierta" ? (
        <div className="pb-14">
          <Hecho
            title="Publicaste la convocatoria"
            action={
              <Link href={`/emergencias/${emergencia.id}/convocatorias`} className={button({ variant: "secondary", size: "sm" })}>
                Verla en la página pública
                <ArrowUpRight className="size-4" aria-hidden />
              </Link>
            }
          >
            Ya aparece en la página pública de convocatorias y los proveedores la ven. Las ofertas llegan aquí, cada una con sus revisiones.
          </Hecho>
        </div>
      ) : null}
      {error ? (
        <p className="mb-10 rounded-[20px] bg-alerta-50 px-6 py-4 text-[15px] text-alerta" role="alert">
          {error}
        </p>
      ) : null}

      {/* Asignada: los pagos que nacieron y el código de cada entrega para la junta */}
      {convocatoria.status === "asignada" && asignacion ? (
        <Capitulo
          tone="noche"
          id="asignada"
          title={`Asignada a ${winner}`}
          lead={`Se asignó el ${dateShort(asignacion.date)} a ${pesos(asignacion.unitPrice)} por unidad. Cada entrega tiene su folio común y su código para la junta de ${municipio}.`}
          action={
            <Link href={`/emergencias/${emergencia.id}/pagos`} className={button({ variant: "outlineLight", size: "sm" })}>
              Ver los pagos en la página pública
              <ArrowUpRight className="size-4" aria-hidden />
            </Link>
          }
        >
          {just ? (
            <div className="mb-10">
              <Hecho dark title={`Asignaste la convocatoria a ${just}`}>
                Se {pagos.length === 1 ? "creó 1 pago" : `crearon ${pagos.length} pagos`} y la llave de Cupo espera la firma de otra cuenta, {firmanteDe(convocatoria.buyer)?.name ?? "el ordenador del gasto"}: quien asigna no aprueba. También faltan la
                factura del proveedor y el recibido de la junta.
              </Hecho>
            </div>
          ) : null}
          <ul>
            {pagos.map((pago) => (
              <li key={pago.entrega.id} className="grid items-center gap-x-12 gap-y-6 border-t border-white/15 py-8 md:grid-cols-[minmax(0,1fr)_auto_auto] lg:grid-cols-[minmax(0,1fr)_10rem_auto_12rem]">
                <div className="min-w-0">
                  <Link href={`/emergencias/${pago.emergencia}/pagos/${pago.entrega.folio}`} className="num text-[14px] font-medium text-white/60 underline decoration-white/30 underline-offset-4 hover:text-white">
                    {pago.entrega.folio}
                  </Link>
                  <p className="mt-1.5 text-[18px] font-semibold">
                    Entrega {pago.entrega.n}: {number(pago.entrega.qty)} {pago.asignacion.unit}
                  </p>
                </div>
                <p className="num font-display text-[34px] leading-none font-semibold tracking-[-0.04em]">{money(pago.entrega.amount)}</p>
                <ol className="flex gap-4" aria-label={KEYS.map((key) => `${key.name}: ${pago.keys[key.id].state}`).join(", ")}>
                  {KEYS.map((key) => (
                    <li key={key.id} className="flex flex-col items-center gap-1.5">
                      <LlaveSlot state={pago.keys[key.id].state} size="md" dark />
                      <span className="text-[12px] text-white/55">{key.name}</span>
                    </li>
                  ))}
                </ol>
                <div className="md:col-span-3 lg:col-span-1 lg:text-right">
                  {pago.entrega.code && pago.keys.recibido.state === "espera" ? (
                    <>
                      <p className="text-[13px] text-white/55">Código para la junta</p>
                      <p className="num mt-1 font-display text-[34px] leading-none font-semibold tracking-[0.16em]">{pago.entrega.code}</p>
                    </>
                  ) : (
                    <p className="text-[14px] text-white/55">{pago.keys.recibido.state === "girada" ? "La junta ya confirmó" : "Sin código pendiente"}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-2 max-w-[48rem] border-t border-white/15 pt-6 text-[14px] leading-relaxed text-white/55">
            Dale a la junta de acción comunal de {municipio} el código de cada entrega: con él confirma lo que llegó y el pago gira. Solo tú y la junta lo ven.
          </p>
        </Capitulo>
      ) : null}

      {/* Sin cupo: la llave de Cupo no gira, y se dice qué hacer */}
      {canAct && missingCupo > 0 && rubro ? (
        <Franja tone="white" className="py-16 lg:py-20" label="sin-cupo">
          <div className="grid gap-10 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:items-center lg:gap-14">
            <LlaveSlot state="frenada" />
            <div className="max-w-[44rem]">
              <p className="text-[14px] font-semibold text-alerta">La llave de Cupo no gira</p>
              <h2 id="sin-cupo" className="mt-2 font-display text-[clamp(1.6rem,2.3vw,2.1rem)] leading-[1.1] font-semibold tracking-[-0.03em] text-tinta">
                No puedes asignar esta convocatoria: {rubro.name.toLowerCase()} no tiene cupo
              </h2>
              <p className="mt-4 text-[17px] leading-relaxed text-niebla">
                {rubro.name} tiene {money(rubro.free)} libres de un tope de {money(rubro.tope)}, y {best ? `la mejor oferta cuesta ${money(best.amount)}` : `la compra costaría unos ${money(convocatoria.estimate)}`}. Coordinación puede mover el reparto o entrar un aporte.
              </p>
            </div>
            <div className="lg:text-right">
              <p className="text-[14px] font-medium text-niebla">Faltan en el cupo</p>
              <p className="num mt-2 font-display text-[clamp(2.2rem,3.4vw,3.2rem)] leading-none font-semibold tracking-[-0.035em] text-alerta">{money(missingCupo)}</p>
              <Link href={`/emergencias/${emergencia.id}/plata`} className={`mt-4 inline-block text-[14.5px] ${textLink}`}>
                Ver los topes por rubro
              </Link>
            </div>
          </div>
        </Franja>
      ) : null}

      {/* La mesa: las ofertas lado a lado */}
      <Capitulo
        tone="piedra"
        id="ofertas"
        title={convocatoria.status === "asignada" ? "Las ofertas que llegaron" : "Compara las ofertas"}
        lead={
          convocatoria.status === "asignada"
            ? "Así quedaron las ofertas cuando se asignó."
            : `Una al lado de la otra. La más barata que pasa todas las revisiones queda sugerida; la que cobra más que el techo (${Math.round(convocatoria.ref.tolerance * 100)} % sobre la referencia), o viene de un proveedor en revisión, no se puede asignar.`
        }
      >
        {convocatoria.ofertas.length === 0 ? (
          <Empty
            title="Nadie se ha postulado todavía"
            action={
              <Link href={`/emergencias/${emergencia.id}/convocatorias`} className={button({ variant: "secondary", size: "sm" })}>
                Verla en la página pública
                <ArrowUpRight className="size-4" aria-hidden />
              </Link>
            }
          >
            Recibe ofertas hasta el {dateShort(convocatoria.closes)}. Los proveedores inscritos la ven en la página pública de convocatorias.
          </Empty>
        ) : (
          <Mesa
            convocatoria={convocatoria}
            bestId={convocatoria.status === "abierta" ? best?.id : undefined}
            wonProvider={convocatoria.status === "asignada" ? asignacion?.provider : undefined}
            canAct={canAct}
            balance={bolsa.balance}
            onAssign={asignar}
          />
        )}
      </Capitulo>
    </>
  );
}

/* ---------- La mesa de ofertas ---------- */

/**
 * La diferencia contra la referencia: la raya del centro es el precio de referencia; la barra crece a la izquierda
 * si cobra menos y a la derecha si cobra más. La zona del fondo es donde ya no se puede asignar.
 */
function DiffBar({ diff, span, limit }: { diff: number; span: number; limit: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  const reduce = useReducedMotion();
  const over = diff > limit;
  const width = (Math.min(Math.abs(diff), span) / span) * 50;
  const tolerance = 50 + (Math.min(limit, span) / span) * 50;
  return (
    <div ref={ref} className="relative h-7 w-full" aria-hidden>
      <div className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-piedra" />
      <div className="absolute inset-y-0 right-0 rounded-r-full bg-alerta-50" style={{ left: `${tolerance}%` }} />
      <div className="absolute inset-y-0 border-l border-dashed border-alerta/60" style={{ left: `${tolerance}%` }} />
      <motion.div
        className={`absolute top-1/2 h-2 -translate-y-1/2 ${over ? "bg-alerta" : "bg-tinta"} ${diff < 0 ? "rounded-l-full" : "rounded-r-full"}`}
        style={diff < 0 ? { right: "50%" } : { left: "50%" }}
        initial={reduce ? false : { width: 0 }}
        animate={{ width: seen || reduce ? `${width}%` : 0 }}
        transition={{ duration: 0.9, ease: easeSalida }}
      />
      <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-tinta" />
    </div>
  );
}

const area =
  "w-full resize-none rounded-2xl bg-white px-4 py-3 text-[15px] leading-snug text-tinta ring-1 ring-inset ring-linea outline-none transition-shadow duration-200 placeholder:text-humo hover:ring-humo focus:ring-2 focus:ring-tinta";

const ROWS = ["Precio por unidad", "Contra la referencia", "Total", "Entrega en", "Proveedor", "Precio", "Su tope", "Cupo del rubro", "Tu saldo"] as const;

function CheckCell({ check }: { check?: Check }) {
  if (!check) return <span className="text-[13.5px] text-humo">No aplica</span>;
  return (
    <span className="flex items-start gap-2.5">
      <StateIcon state={check.state} className="mt-px size-5" />
      <span className={`text-[13.5px] leading-snug ${check.state === "frenada" ? "text-alerta" : "text-tinta"}`}>{check.text}</span>
    </span>
  );
}

/** Las ofertas lado a lado, fila por fila: precio, diferencia, total, días y cada revisión. Cada columna termina en su botón. */
function Mesa({
  convocatoria,
  bestId,
  wonProvider,
  canAct,
  balance,
  onAssign,
}: {
  convocatoria: ConvocatoriaVista;
  bestId?: string;
  wonProvider?: string;
  canAct: boolean;
  balance: number;
  onAssign: (oferta: OfertaVista, motivo?: string) => void;
}) {
  const { view } = usePanel();
  const reduce = useReducedMotion();
  // La oferta que se está justificando antes de asignar, y lo que se lleva escrito.
  const [justificando, setJustificando] = useState<string | null>(null);
  const [motivo, setMotivo] = useState("");
  const limit = convocatoria.ref.tolerance;
  const open = convocatoria.status === "abierta";
  const alertas = open ? alertasDeMesa(convocatoria) : [];
  const labels = open ? [...ROWS] : ROWS.slice(0, 7);
  const count = labels.length + 1 + (canAct ? 1 : 0);
  const span = Math.max(0.3, limit * 1.25, ...convocatoria.ofertas.map((item) => Math.abs(item.diff) * 1.1));
  const n = convocatoria.ofertas.length;
  const cell = "border-t border-linea px-6 py-4 flex items-center";

  return (
    <div className="-mx-2 overflow-x-auto px-2 pb-2">
      {alertas.length ? (
        <ul className="mb-8 max-w-[52rem] space-y-3">
          {alertas.map((alerta) => (
            <li key={alerta.text} className="flex items-start gap-3 text-[15px] leading-snug text-tinta">
              <StateIcon state={alerta.state} className="mt-px size-5 shrink-0" />
              {alerta.text}.
            </li>
          ))}
        </ul>
      ) : null}
      <div
        className="grid gap-x-3 [--etiquetas:6.5rem] md:gap-x-4 md:[--etiquetas:10rem]"
        style={{
          gridTemplateColumns: `var(--etiquetas) repeat(${n}, minmax(15rem, ${n === 1 ? "28rem" : "1fr"}))`,
          gridTemplateRows: `repeat(${count}, auto)`,
          minWidth: `calc(var(--etiquetas) + ${n * 16}rem)`,
        }}
      >
        {/* Los nombres de las filas */}
        <div className="grid" style={{ gridRow: `span ${count}`, gridTemplateRows: "subgrid" }}>
          <span />
          {labels.map((text) => (
            <span key={text} className="flex items-center border-t border-linea py-4 text-[13.5px] font-medium text-niebla">
              {text}
            </span>
          ))}
          {canAct ? <span /> : null}
        </div>

        {convocatoria.ofertas.map((oferta) => {
          const assignChecks = open ? revisarAsignacion(view, convocatoria, oferta.amount, balance) : [];
          const blocked = worst([...oferta.checks, ...assignChecks]) === "frenada";
          const firstStop = oferta.checks.find((check) => check.state === "frenada") ?? assignChecks.find((check) => check.state === "frenada");
          const suggested = oferta.id === bestId;
          const won = wonProvider !== undefined && oferta.provider === wonProvider;
          const lost = wonProvider !== undefined && !won;
          const over = oferta.diff > limit;
          const razones = open && !blocked ? razonesParaJustificar(view, convocatoria, oferta) : [];
          const name = oferta.supplier?.name ?? "Proveedor sin inscribir";
          const diffText =
            Math.abs(oferta.diff) < 0.01 ? "Igual a la referencia" : `${percent(Math.abs(oferta.diff), 1)} % ${oferta.diff > 0 ? "más caro" : "más barato"} que la referencia`;
          return (
            <motion.article
              key={oferta.id}
              aria-label={`Oferta de ${name}`}
              className={`grid rounded-[26px] bg-white ${suggested ? "shadow-[0_0_0_2px_var(--color-bosque-700)]" : won ? "shadow-[0_0_0_2px_var(--color-tinta)]" : ""}`}
              style={{ gridRow: `span ${count}`, gridTemplateRows: "subgrid" }}
              initial={false}
              animate={{ opacity: lost ? 0.55 : 1, y: won && !reduce ? [0, -6, 0] : 0 }}
              transition={{ duration: 0.7, ease: easeSalida }}
            >
              <header className="flex min-h-[7.5rem] flex-col justify-between gap-3 px-6 pt-6 pb-4">
                <div className="flex min-h-7 items-start justify-between gap-3">
                  {won ? <span className={chip("ok")}>Asignada</span> : suggested ? <span className={chip("ok")}>Sugerida</span> : oferta.state === "frenada" ? <span className={chip("alerta")}>Con alerta</span> : oferta.state === "espera" ? <span className={chip("espera")}>Pide justificación</span> : <span />}
                </div>
                <div>
                  <p className="text-[16px] leading-snug font-semibold text-tinta">{name}</p>
                  <p className="mt-0.5 text-[13px] text-niebla">Se postuló el {dateShort(oferta.date)}</p>
                </div>
              </header>
              <div className={cell}>
                <span className="num font-display text-[34px] leading-none font-semibold tracking-[-0.04em] text-tinta">{pesos(oferta.unitPrice)}</span>
              </div>
              <div className={`${cell} flex-col items-stretch gap-2`}>
                <DiffBar diff={oferta.diff} span={span} limit={limit} />
                <span className={`text-[13.5px] ${over ? "font-medium text-alerta" : "text-niebla"}`}>{diffText}</span>
              </div>
              <div className={cell}>
                <span className="num font-display text-[22px] font-semibold tracking-[-0.025em] text-tinta">{money(oferta.amount)}</span>
              </div>
              <div className={cell}>
                <span className="num text-[16px] font-semibold text-tinta">{plural(oferta.days, "día", "días")}</span>
              </div>
              {[0, 1, 2].map((index) => (
                <div key={index} className={`${cell} items-start`}>
                  <CheckCell check={oferta.checks[index]} />
                </div>
              ))}
              {open
                ? [0, 1].map((index) => (
                    <div key={`a${index}`} className={`${cell} items-start`}>
                      <CheckCell check={assignChecks[index]} />
                    </div>
                  ))
                : null}
              {canAct ? (
                <div className="border-t border-linea p-5">
                  {blocked ? (
                    <p className="px-1 text-[14px] leading-snug text-niebla">
                      <span className="font-semibold text-alerta">No se puede asignar.</span> {firstStop?.text}
                    </p>
                  ) : razones.length && justificando === oferta.id ? (
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        if (motivo.trim().length >= MIN_JUSTIFICACION) onAssign(oferta, motivo.trim());
                      }}
                    >
                      <label htmlFor={`motivo-${oferta.id}`} className={fieldLabel}>
                        Por qué asignas esta oferta
                      </label>
                      <textarea
                        id={`motivo-${oferta.id}`}
                        autoFocus
                        required
                        rows={3}
                        value={motivo}
                        onChange={(event) => setMotivo(event.target.value)}
                        placeholder="Entrega más rápido, el otro proveedor no tiene inventario…"
                        className={area}
                      />
                      <p className="mt-2 text-[13px] leading-snug text-niebla">{razones.join(". ")}. Tu razón queda en la bitácora.</p>
                      <button type="submit" disabled={motivo.trim().length < MIN_JUSTIFICACION} className={`${button({ variant: "secondary", size: "md" })} mt-3 h-auto! min-h-12 w-full py-3 text-center leading-snug`}>
                        <Gavel className="size-4" aria-hidden />
                        Asignar a {shortName(name)}
                      </button>
                    </form>
                  ) : razones.length ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setJustificando(oferta.id);
                          setMotivo("");
                        }}
                        className={`${button({ variant: "secondary", size: "md" })} h-auto! min-h-12 w-full py-3 text-center leading-snug`}
                      >
                        <Gavel className="size-4" aria-hidden />
                        Asignar con justificación
                      </button>
                      <p className="mt-2.5 px-1 text-[13px] leading-snug text-niebla">{razones[0]}.</p>
                    </>
                  ) : (
                    <button type="button" onClick={() => onAssign(oferta)} className={`${button({ variant: suggested ? "go" : "secondary", size: "md" })} h-auto! min-h-12 w-full py-3 text-center leading-snug`}>
                      <Gavel className="size-4" aria-hidden />
                      Asignar a {shortName(name)}
                    </button>
                  )}
                </div>
              ) : null}
            </motion.article>
          );
        })}
      </div>
      <p className="mt-6 text-[13px] text-niebla">
        En la barra, la raya negra es el precio de referencia ({pesos(convocatoria.refPrice)}). La zona roja empieza en {Math.round(limit * 100)} % más caro
        {convocatoria.ref.origen === "base" ? `, el techo de ${pesos(convocatoria.ref.techo)}` : ""}: ahí la oferta no se puede asignar.
      </p>
      <p className="mt-2 max-w-[52rem] text-[13px] text-niebla">
        {convocatoria.ref.nota}.{convocatoria.ref.origen === "base" ? ` ${FUENTE_BASE[convocatoria.base]}.` : ""}
      </p>
    </div>
  );
}
