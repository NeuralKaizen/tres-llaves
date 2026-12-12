"use client";

import { ArrowUpRight, Building2 } from "lucide-react";
import { useInView, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRef } from "react";

import { CheckList, StateIcon } from "@/components/base/llaves";
import { Cifra } from "@/components/base/cifra";
import { Empty, PageIntro } from "@/components/base/seccion";
import { RUBRO_ICONS } from "@/components/rubro-icon";
import { HOY, type EmergenciaId } from "@/lib/datos";
import { useVista } from "@/lib/flujos";
import { dateLong, dateShort, dateTiny, daysBetween, money, number, pesos, rubroName } from "@/lib/llaves";
import { button, container, rows } from "@/lib/ui";
import type { ConvocatoriaVista, OfertaVista, Vista } from "@/lib/vista";

import { estimadoAbierto } from "./derivar";
import { Capitulo, Dato, HASTA_EL_PIE } from "./partes";

/** "en 3 días", "mañana", "hoy" o "cerró". */
function cierre(closes: string): string {
  const days = daysBetween(HOY, closes);
  if (days < 0) return `Cerró el ${dateShort(closes)}`;
  if (days === 0) return `${dateShort(closes)}, hoy`;
  if (days === 1) return `${dateShort(closes)}, mañana`;
  return `${dateShort(closes)}, en ${number(days)} días`;
}

/** La diferencia de una oferta contra el precio de referencia, en palabras. */
function diferencia(diff: number): string {
  if (Math.abs(diff) < 0.005) return "Igual a la referencia";
  return `${Math.round(Math.abs(diff) * 100)} % ${diff > 0 ? "más" : "menos"} que la referencia`;
}

/** La escala de precios de una convocatoria: de un poco menos de la referencia a un poco más que la oferta más cara. */
interface Escala {
  lo: number;
  hi: number;
  ref: number;
  /** Cuánto sobre la referencia empieza la zona roja. */
  tol: number;
}

function escalaDe(convocatoria: ConvocatoriaVista): Escala {
  const ref = convocatoria.refPrice;
  const prices = convocatoria.ofertas.map((oferta) => oferta.unitPrice);
  const lo = Math.min(ref * 0.8, ...prices.map((price) => price * 0.94));
  const tol = convocatoria.ref.tolerance;
  const hi = Math.max(ref * (1 + tol) * 1.18, ...prices.map((price) => price * 1.06));
  return { lo, hi, ref, tol };
}

const at = (escala: Escala, value: number) => ((value - escala.lo) / (escala.hi - escala.lo)) * 100;

/** Las zonas de la escala: lo normal llega hasta el techo de la referencia; más allá, la revisión de precio frena. */
function Zonas({ escala }: { escala: Escala }) {
  const ref = at(escala, escala.ref);
  const edge = at(escala, escala.ref * (1 + escala.tol));
  return (
    <>
      <span aria-hidden className="absolute inset-y-0 bg-piedra" style={{ left: 0, width: `${edge}%` }} />
      <span aria-hidden className="absolute inset-y-0 bg-alerta-50" style={{ left: `${edge}%`, right: 0 }} />
      <span aria-hidden className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-tinta/55" style={{ left: `${ref}%` }} />
    </>
  );
}

/** El carril de una oferta: un punto en su precio, que sale desde la referencia cuando la lista entra en pantalla. */
function Carril({ escala, price, over, seen }: { escala: Escala; price: number; over: boolean; seen: boolean }) {
  return (
    <span className="relative block h-9 overflow-hidden rounded-[10px]" role="img" aria-label={`Precio ${pesos(price)} frente a la referencia de ${pesos(escala.ref)}`}>
      <Zonas escala={escala} />
      <span
        aria-hidden
        className={`absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full ring-4 ring-white transition-[left] duration-[1100ms] ease-[var(--ease-salida)] ${over ? "bg-alerta" : "bg-tinta"}`}
        style={{ left: `${at(escala, seen ? price : escala.ref)}%` }}
      />
    </span>
  );
}

const OFERTA_GRID = "md:grid-cols-[12rem_minmax(0,1fr)_11rem]";

function OfertaFila({ oferta, escala, seen }: { oferta: OfertaVista; escala: Escala; seen: boolean }) {
  const alerts = oferta.checks.filter((check) => check.state !== "girada");
  const over = oferta.diff > escala.tol;
  return (
    <li className="py-6">
      <div className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 md:gap-x-7 ${OFERTA_GRID}`}>
        <span className="min-w-0">
          <span className="block text-[16px] leading-snug font-semibold text-tinta">{oferta.supplier?.name ?? "Empresa sin inscribir"}</span>
          <span className="block text-[13.5px] text-niebla">
            Entrega en {number(oferta.days)} días, se postuló el {dateShort(oferta.date)}
          </span>
        </span>
        <span className="col-span-2 row-start-2 md:col-span-1 md:row-start-auto">
          <Carril escala={escala} price={oferta.unitPrice} over={over} seen={seen} />
        </span>
        <span className="text-right">
          <span className="num block text-[16.5px] font-semibold text-tinta">{pesos(oferta.unitPrice)}</span>
          <span className={`block text-[13px] whitespace-nowrap ${over ? "font-medium text-alerta" : "text-niebla"}`}>{diferencia(oferta.diff)}</span>
          <span className="num block text-[13px] text-niebla">{money(oferta.amount)} en total</span>
        </span>
      </div>
      <div className="mt-4 md:pl-[13.75rem]">
        {alerts.length ? (
          <CheckList checks={alerts} />
        ) : (
          <p className="flex items-center gap-3 text-[14.5px] text-niebla">
            <StateIcon state="girada" className="size-5" />
            Pasa las revisiones: proveedor validado, precio dentro de lo normal y dentro de su tope
          </p>
        )}
      </div>
    </li>
  );
}

/** Las ofertas de una convocatoria sobre una misma escala de precios, con la referencia marcada. */
function Ofertas({ convocatoria }: { convocatoria: ConvocatoriaVista }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -15% 0px" });
  const reduce = useReducedMotion();
  const seen = inView || !!reduce;
  const escala = escalaDe(convocatoria);
  const edge = at(escala, escala.ref * (1 + escala.tol));
  return (
    <div ref={ref}>
      <div className={`hidden items-end gap-x-7 pb-3 text-[13px] font-medium text-niebla md:grid ${OFERTA_GRID}`}>
        <span>Quién se postuló</span>
        <span className="relative h-9">
          <span className="absolute bottom-0 -translate-x-1/2 text-center leading-tight whitespace-nowrap text-tinta" style={{ left: `${at(escala, escala.ref)}%` }}>
            Referencia
            <span className="num block font-normal text-niebla">{pesos(escala.ref)}</span>
          </span>
          <span className="absolute bottom-0 pl-2 leading-tight whitespace-nowrap text-alerta" style={{ left: `${edge}%` }}>
            Más de {Math.round(escala.tol * 100)} %
            <span className="block font-normal">frena</span>
          </span>
        </span>
        <span className="text-right">Precio por unidad</span>
      </div>
      <ul className={rows}>
        {convocatoria.ofertas.map((oferta) => (
          <OfertaFila key={oferta.id} oferta={oferta} escala={escala} seen={seen} />
        ))}
      </ul>
    </div>
  );
}

function Abierta({ convocatoria }: { convocatoria: ConvocatoriaVista }) {
  const necesidad = convocatoria.necesidadVista;
  const Icon = convocatoria.rubro ? RUBRO_ICONS[convocatoria.rubro] : Building2;
  const open = daysBetween(HOY, convocatoria.closes) >= 0;
  return (
    <article
      aria-labelledby={`${convocatoria.id}-titulo`}
      className="grid gap-x-14 gap-y-10 border-t border-linea py-12 first-of-type:border-t-0 first-of-type:pt-0 lg:grid-cols-[22rem_minmax(0,1fr)]"
    >
      <div>
        <p className="flex items-center gap-2.5 text-[14.5px] font-medium text-niebla">
          <Icon className="size-4.5" strokeWidth={1.9} aria-hidden />
          {convocatoria.rubro ? rubroName(convocatoria.rubro) : "Compra"} para {necesidad?.municipioName ?? "el territorio"}
        </p>
        <h3 id={`${convocatoria.id}-titulo`} className="mt-3 font-display text-[32px] leading-[1.02] font-semibold tracking-[-0.032em] text-tinta">
          {number(convocatoria.qty)} {convocatoria.unit}
        </h3>
        <dl className="mt-7 grid grid-cols-2 gap-x-8 gap-y-5">
          <Dato label="Precio de referencia">
            <span className="num">{pesos(convocatoria.refPrice)}</span> por unidad
          </Dato>
          <Dato label="Costaría unos">
            <span className="num">{money(convocatoria.estimate)}</span>
          </Dato>
          <Dato label="Compra">{convocatoria.buyerName}</Dato>
          <Dato label="Cierra">{cierre(convocatoria.closes)}</Dato>
          {necesidad ? (
            <Dato label="Para lo que pidió la alcaldía" className="col-span-2">
              {number(necesidad.qty)} {necesidad.unit} para {number(necesidad.families)} familias;{" "}
              {necesidad.covered > 0 ? `ya hay ${number(Math.min(necesidad.covered, necesidad.qty))} asignados` : "nadie los ha comprado todavía"}
            </Dato>
          ) : null}
        </dl>
        {open ? (
          <Link href={`/proveedor/convocatorias?convocatoria=${convocatoria.id}`} className={`mt-8 ${button({ variant: "primary", size: "md" })}`}>
            Postular mi empresa
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        ) : (
          <p className="mt-8 text-[15px] text-niebla">Ya cerró: {convocatoria.buyerName} está eligiendo entre las ofertas.</p>
        )}
      </div>
      <div className="min-w-0">
        <p className="text-[15px] font-semibold text-tinta">
          {convocatoria.ofertas.length === 0
            ? "Todavía no llega ninguna oferta"
            : convocatoria.ofertas.length === 1
              ? "Una oferta recibida"
              : `${number(convocatoria.ofertas.length)} ofertas recibidas, la más barata primero`}
        </p>
        {convocatoria.ofertas.length ? (
          <div className="mt-5">
            <Ofertas convocatoria={convocatoria} />
          </div>
        ) : (
          <p className="mt-4 max-w-[34rem] border-t border-linea pt-5 text-[15.5px] leading-relaxed text-niebla">
            Cuando una empresa se postule, aquí se verá su precio, la diferencia contra la referencia y lo que encontraron las revisiones.
          </p>
        )}
      </div>
    </article>
  );
}

function Asignadas({ view, items }: { view: Vista; items: ConvocatoriaVista[] }) {
  return (
    <ul className={rows}>
      {items.map((convocatoria) => {
        const asignacion = view.asignaciones.find((item) => item.convocatoria === convocatoria.id);
        const pago = asignacion ? view.pagos.find((item) => item.asignacion.id === asignacion.id) : undefined;
        const total = asignacion ? asignacion.entregas.reduce((sum, entrega) => sum + entrega.amount, 0) : 0;
        return (
          <li key={convocatoria.id} className="grid gap-x-8 gap-y-2 py-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_8rem_auto] md:items-center">
            <span className="min-w-0">
              <span className="block text-[16px] font-semibold text-tinta">
                {number(convocatoria.qty)} {convocatoria.unit}
              </span>
              <span className="block text-[14px] text-niebla">
                Para {convocatoria.necesidadVista?.municipioName ?? "el territorio"}, publicada el {dateTiny(convocatoria.opened)}
              </span>
            </span>
            <span className="text-[15px] text-tinta">
              {asignacion && pago
                ? `${pago.buyer} la asignó a ${pago.provider?.name ?? "un proveedor"} a ${pesos(asignacion.unitPrice)} por unidad`
                : "Se cerró sin asignación en la plataforma"}
            </span>
            <span className="num text-[17px] font-semibold text-tinta md:text-right">{asignacion ? money(total) : ""}</span>
            {pago ? (
              <Link href={`/emergencias/${view.emergencia.id}/pagos/${pago.entrega.folio}`} className={button({ variant: "secondary", size: "sm" })}>
                Ver el pago {pago.entrega.folio}
              </Link>
            ) : (
              <span />
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Las convocatorias de una emergencia activa: qué se compra, las ofertas con sus alertas y lo ya asignado. */
export function ConvocatoriasPublicas({ id }: { id: EmergenciaId }) {
  const view = useVista(id);
  const { emergencia } = view;
  const base = `/emergencias/${emergencia.id}`;

  if (emergencia.status === "cerrada") {
    return (
      <div className={`${container} pb-16`}>
        <PageIntro
          title="Las compras de esta emergencia ya terminaron"
          lead={`Se cerró el ${emergencia.end ? dateLong(emergencia.end) : "día de su cierre"}. No hay convocatorias abiertas: lo que queda es ver cómo le fue.`}
        />
        <Empty
          title="No hay convocatorias en una emergencia cerrada"
          action={
            <Link href={`${base}/calificacion`} className={button({ variant: "primary", size: "md" })}>
              Ver su calificación
            </Link>
          }
        >
          Su calificación muestra la nota, los proveedores y el reparto que deja para la próxima emergencia parecida.
        </Empty>
      </div>
    );
  }

  const abiertas = view.convocatorias.filter((item) => item.status === "abierta").sort((a, b) => a.closes.localeCompare(b.closes));
  const asignadas = view.convocatorias.filter((item) => item.status === "asignada");

  return (
    <div className={HASTA_EL_PIE}>
      <div className={container}>
        <PageIntro
          title="Lo que se está comprando ahora"
          lead="Quien compra publica lo que necesita y cualquier empresa inscrita se postula. Las ofertas y sus alertas son públicas: así se ve quién cobra de más antes de que se le pague."
          aside={
            <Cifra
              label="En convocatoria"
              value={estimadoAbierto(view)}
              note={`${abiertas.length === 1 ? "Una convocatoria abierta" : `${number(abiertas.length)} convocatorias abiertas`}, a precio de referencia`}
            />
          }
        />
      </div>

      <Capitulo
        id="abiertas"
        tone="blanco"
        title={abiertas.length ? "Abiertas: todavía te puedes postular" : "No hay convocatorias abiertas"}
        lead="La que cierra primero va arriba. Cada oferta se ve contra el precio de referencia, que es la mediana de las facturas de la emergencia y de SECOP."
      >
        {abiertas.length ? (
          abiertas.map((convocatoria) => <Abierta key={convocatoria.id} convocatoria={convocatoria} />)
        ) : (
          <Empty
            title="Nada abierto por ahora"
            action={
              <Link href={`${base}/territorio`} className={button({ variant: "secondary", size: "sm" })}>
                Ver lo que falta en el territorio
              </Link>
            }
          >
            Cuando quien compra publique una compra nueva, aparece aquí con sus ofertas.
          </Empty>
        )}
      </Capitulo>

      {asignadas.length ? (
        <Capitulo
          id="asignadas"
          tone="piedra"
          title="Ya asignadas"
          lead="Convocatorias que se cerraron con un proveedor. Cada una ya tiene su folio y su viaje."
        >
          <Asignadas view={view} items={asignadas} />
        </Capitulo>
      ) : null}
    </div>
  );
}
