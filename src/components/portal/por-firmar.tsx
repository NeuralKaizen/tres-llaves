"use client";

// La portada del ordenador del gasto: la pila de órdenes que esperan su firma. Adelante, el recibo de la primera
// con el botón para firmar; detrás asoman las que siguen. Al lado, lo que tiene que mirar antes de firmar: quién
// eligió la oferta y por qué, cuánto cobra contra la referencia, la empresa y el cupo que queda. Él no publica ni
// elige ofertas: firma lo que eligió la otra cuenta de su entidad.

import { ArrowRight, ArrowUpRight, Quote } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { StateIcon } from "@/components/base/llaves";
import { dateShort, money, pesos } from "@/lib/llaves";
import { cerrar, pagosDe, pendientesDe } from "@/lib/portal/modelo";
import { blockTitle, button, card } from "@/lib/ui";
import type { Pago } from "@/lib/vista";

import { FirmarOrden } from "./acciones-folio";
import { corto } from "./convocatoria";
import { InicioEjecutor, TuCupo } from "./inicio-ejecutor";
import { Recibo } from "./recibo";
import { Encabezado, usePortal } from "./shell";

const ESTADO_EMPRESA = { validado: "Validada", revision: "En revisión", rechazado: "No pasó" } as const;

/** Lo que el ordenador mira antes de firmar una orden. */
function AntesDeFirmar({ pago }: { pago: Pago }) {
  const { view } = usePortal();
  const { asignacion } = pago;
  const convocatoria = asignacion.convocatoria ? view.convocatorias.find((item) => item.id === asignacion.convocatoria) : undefined;
  const ref = convocatoria?.refPrice;
  const diff = ref ? asignacion.unitPrice / ref - 1 : undefined;
  const otras = convocatoria ? convocatoria.ofertas.filter((oferta) => oferta.provider !== asignacion.provider).length : 0;
  const provider = pago.provider;
  const justificacion = asignacion.justificacion;
  const checks = pago.keys.cupo.checks;

  return (
    <section aria-labelledby="t-antes" className={`${card} p-6`}>
      <h2 id="t-antes" className={blockTitle}>
        Antes de firmar
      </h2>
      <dl className="mt-4 grid gap-[9px] text-[14.5px]">
        <div className="flex justify-between gap-5">
          <dt className="shrink-0 text-niebla">{asignacion.assignedBy ? "La eligió" : "Se eligió"}</dt>
          <dd className="text-right text-tinta">{asignacion.assignedBy ? `${asignacion.assignedBy}, el ${dateShort(asignacion.date)}` : `El ${dateShort(asignacion.date)}`}</dd>
        </div>
        {convocatoria ? (
          <div className="flex justify-between gap-5">
            <dt className="text-niebla">Entre</dt>
            <dd className="text-right text-tinta">{otras === 0 ? "Fue la única oferta" : `${otras + 1} ofertas`}</dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-5">
          <dt className="text-niebla">Precio</dt>
          <dd className="text-right text-tinta">
            {pesos(asignacion.unitPrice)} por {asignacion.item.toLowerCase()}
            {diff !== undefined ? (
              <span className={`block text-[13px] ${diff > 0.1 ? "text-maiz-800" : "text-niebla"}`}>
                {Math.abs(diff) < 0.005 ? "igual a la referencia" : `${Math.round(Math.abs(diff) * 100)} % ${diff > 0 ? "sobre" : "bajo"} la referencia de ${pesos(ref ?? 0)}`}
              </span>
            ) : null}
          </dd>
        </div>
        {provider ? (
          <div className="flex justify-between gap-5">
            <dt className="text-niebla">Empresa</dt>
            <dd className="text-right text-tinta">
              {corto(provider.name)}
              <span className="block text-[13px] text-niebla">
                {ESTADO_EMPRESA[provider.status]} en RUES, DIAN y SECOP.{" "}
                <Link href={`/portal/ejecutor/proveedores?nit=${provider.nit}`} className="font-medium text-tinta underline decoration-linea underline-offset-4 hover:decoration-tinta">
                  Ver su expediente
                </Link>
              </span>
            </dd>
          </div>
        ) : null}
      </dl>

      {justificacion ? (
        <figure className="mt-5 rounded-[18px] bg-maiz-50 px-4 py-3.5 text-maiz-800">
          <figcaption className="text-[13px] font-semibold">Se eligió con justificación</figcaption>
          <p className="mt-0.5 text-[13px] leading-[1.45]">{cerrar(justificacion.razones.join(". "))}</p>
          <blockquote className="mt-2.5 flex gap-2 border-t border-maiz-100 pt-2.5 text-[14px] leading-[1.45] text-tinta">
            <Quote className="mt-0.5 size-4 shrink-0 text-maiz-800" aria-hidden />
            {cerrar(justificacion.motivo)}
          </blockquote>
        </figure>
      ) : null}

      <ul className="mt-5 space-y-2.5 border-t border-dashed border-linea pt-4">
        {checks.map((check) => (
          <li key={`${check.source}-${check.text}`} className="flex items-start gap-2.5 text-[13.5px] leading-[1.45] text-tinta">
            <StateIcon state={check.state} className="mt-px size-[18px] shrink-0" />
            <span>
              {cerrar(check.text)}
              {check.source ? <span className="block text-[12.5px] text-niebla">{check.source}</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Las órdenes que esperan firma, una encima de otra. Detrás del recibo asoman las que siguen. */
function Pila({ pago, detras, onFirmado, siguiente }: { pago: Pago; detras: number; onFirmado: () => void; siguiente?: () => void }) {
  const { cerrada } = usePortal();
  return (
    <div className={`relative ${detras > 1 ? "pb-7" : detras > 0 ? "pb-3.5" : ""}`}>
      {detras > 1 ? <div aria-hidden className="recibo-borde absolute inset-x-8 top-8 bottom-0 rounded-[28px] bg-[#e3e3dc]" /> : null}
      {detras > 0 ? <div aria-hidden className={`recibo-borde absolute inset-x-4 top-4 rounded-[28px] bg-[#ecece6] ${detras > 1 ? "bottom-3.5" : "bottom-0"}`} /> : null}
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={pago.entrega.id}
          className="relative"
          initial={{ opacity: 0, y: 18, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -28, rotate: -1.5 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        >
          <Recibo pago={pago} rol="ejecutor" tuTurno={pago.keys.cupo.state !== "girada"}>
            {cerrada ? null : (
              <FirmarOrden key={pago.entrega.id} pago={pago} onFirmado={onFirmado}>
                {siguiente ? (
                  <button type="button" onClick={siguiente} className={`${button({ variant: "secondary", size: "md" })} w-full`}>
                    Siguiente orden
                    <ArrowRight className="size-4" aria-hidden />
                  </button>
                ) : null}
              </FirmarOrden>
            )}
          </Recibo>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/** Lo que ya firmó: las órdenes de su entidad con la llave de Cupo girada, las últimas primero. */
function Firmadas({ pagos }: { pagos: Pago[] }) {
  const firmadas = pagos.filter((pago) => !pago.rejected && pago.keys.cupo.state === "girada");
  const recientes = [...firmadas].sort((a, b) => b.asignacion.date.localeCompare(a.asignacion.date)).slice(0, 4);
  if (firmadas.length === 0) return null;
  return (
    <section aria-labelledby="t-firmadas" className={`${card} p-6`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="t-firmadas" className={blockTitle}>
          Ya firmadas
        </h2>
        <Link href="/portal/ejecutor/pagos" className="inline-flex items-center gap-1 text-[14px] font-medium whitespace-nowrap text-niebla transition-colors hover:text-tinta">
          Ver las {firmadas.length}
          <ArrowUpRight className="size-[15px]" aria-hidden />
        </Link>
      </div>
      <ul className="mt-3">
        {recientes.map((pago) => (
          <li key={pago.entrega.id} className="border-t border-linea first:border-0">
            <Link href={`/portal/ejecutor/pagos?folio=${pago.entrega.folio}`} className="-mx-2 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 rounded-[12px] px-2 py-3 transition-colors hover:bg-papel">
              <span className="min-w-0">
                <span className="block truncate text-[14.5px] leading-[1.3] font-semibold text-tinta">{pago.asignacion.title}</span>
                <span className="num block text-[13px] text-niebla">
                  {pago.entrega.folio}, entrega {pago.entrega.n}: {pago.phase === "pagada" ? "giró" : pago.phase === "frenada" ? "frenado" : "espera otra llave"}
                </span>
              </span>
              <span className="num self-center text-[14.5px] font-semibold text-tinta">{money(pago.entrega.amount)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PorFirmar() {
  const { view, cuenta, nit, cerrada } = usePortal();
  const pendientes = useMemo(() => pendientesDe(view, cuenta, nit), [view, cuenta, nit]);
  const pagos = useMemo(() => pagosDe(view, cuenta, nit), [view, cuenta, nit]);
  const ordenes = pendientes.filter((item) => item.tuyo && item.kind === "orden");
  // La orden que tienes adelante. La que acabas de firmar se queda a la vista hasta que pasas a la siguiente.
  const [adelante, setAdelante] = useState<string | null>(null);
  const folio = adelante ?? ordenes[0]?.folio;
  const pago = folio ? view.pagos.find((item) => item.entrega.folio === folio) : undefined;
  const restantes = ordenes.filter((item) => item.folio !== folio);
  const monto = ordenes.reduce((total, item) => total + (item.monto ?? 0), 0);
  // Una oferta elegida da una orden por entrega: las justificaciones se cuentan por oferta, no por orden.
  const justificadas = new Set(
    ordenes.flatMap((item) => {
      const asignacion = view.pagos.find((candidate) => candidate.entrega.folio === item.folio)?.asignacion;
      return asignacion?.justificacion ? [asignacion.id] : [];
    }),
  ).size;

  const title = ordenes.length === 0 ? "No tienes órdenes por firmar" : ordenes.length === 1 ? "Tienes una orden por firmar" : `Tienes ${ordenes.length} órdenes por firmar`;
  const lead = cerrada
    ? "Esta emergencia ya se cerró: no hay nada por firmar."
    : ordenes.length > 0
      ? `${ordenes.length === 1 ? "Vale" : "Suman"} ${money(monto)}. Sin tu firma no gira la llave de Cupo y no sale ningún pago.${justificadas ? ` ${justificadas === 1 ? "Una oferta se eligió" : `${justificadas} ofertas se eligieron`} con justificación: léela antes de firmar.` : ""}`
      : "Cuando se elija una oferta en una convocatoria de tu entidad, su orden llega aquí con lo que tienes que mirar antes de firmar.";

  return (
    <>
      <Encabezado
        title={title}
        lead={lead}
        actions={
          <Link href={`/emergencias/${view.emergencia.id}`} className={button({ variant: "secondary", size: "sm" })}>
            Ver la página pública
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        }
      />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)_minmax(0,0.95fr)]">
        <div className="min-w-0">
          {pago ? (
            <Pila
              pago={pago}
              detras={Math.min(restantes.length, 2)}
              onFirmado={() => setAdelante(pago.entrega.folio)}
              siguiente={restantes.length > 0 ? () => setAdelante(restantes[0].folio ?? null) : undefined}
            />
          ) : (
            <div className={`${card} p-6`}>
              <p className="text-[15px] font-semibold text-tinta">Nada espera tu firma</p>
              <p className="mt-1 text-[14px] leading-[1.45] text-niebla">Las convocatorias abiertas siguen recibiendo ofertas. Cuando se elija una, la ves aquí.</p>
              <Link href="/portal/ejecutor/convocatorias" className={`${button({ variant: "secondary", size: "sm" })} mt-4`}>
                Ver las convocatorias
              </Link>
            </div>
          )}
        </div>
        {pago ? <AntesDeFirmar key={pago.entrega.id} pago={pago} /> : null}
        <div className="grid gap-4 lg:col-span-2 lg:grid-cols-2 xl:col-span-1 xl:grid-cols-1">
          <TuCupo className="" />
          <Firmadas pagos={pagos} />
        </div>
      </div>
    </>
  );
}

/** La portada del ejecutor: el Hoy de quien compra o la pila del ordenador del gasto. */
export function PortadaEjecutor() {
  const { cuenta } = usePortal();
  return cuenta.firma ? <PorFirmar /> : <InicioEjecutor />;
}
