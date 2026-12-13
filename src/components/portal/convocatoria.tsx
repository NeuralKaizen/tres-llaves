"use client";

// Una convocatoria con la forma del recibo: qué se pide, cuánto vale a precio de referencia, quién paga y quién
// compra, y sus ofertas. Quien compra elige aquí la oferta; si la elegida sale de la regla, deja la razón por
// escrito. La orden que resulta espera la firma del ordenador del gasto, que es otra cuenta. El ordenador y el
// proveedor ven la misma convocatoria, sin botones.

import { ArrowRight, Gavel } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { StateIcon } from "@/components/base/llaves";
import { actorName } from "@/lib/datos";
import { asignarOferta } from "@/lib/flujos";
import { dateShort, money, number, pesos } from "@/lib/llaves";
import { alertasDeMesa, MIN_JUSTIFICACION, razonesParaJustificar } from "@/lib/motor/mesa";
import { firmanteDe } from "@/lib/portal/cuentas";
import { cerrar, ejecutorDeFuente, minuscula, porQueNo, sinEleccion } from "@/lib/portal/modelo";
import { button } from "@/lib/ui";
import type { ConvocatoriaVista, OfertaVista, Vista } from "@/lib/vista";

import { useFolio } from "./folio";
import { FilaLista, pozo } from "./piezas";
import { useAncho, usePortal } from "./shell";

/* ---------- Palabras ---------- */

export const donde = (convocatoria: ConvocatoriaVista) => convocatoria.necesidadVista?.municipioName ?? "el territorio";
export const tituloConvocatoria = (convocatoria: ConvocatoriaVista) => `${number(convocatoria.qty)} ${convocatoria.unit} para ${donde(convocatoria)}`;
export const cuantasOfertas = (n: number) => (n === 0 ? "Nadie se ha postulado" : n === 1 ? "Una oferta" : `${n} ofertas`);
/** El nombre de una empresa sin "S.A.S.", para botones y listas cortas. */
export const corto = (name: string) => name.replace(/,?\s+S\.A\.S\.?$/, "");

const diferencia = (diff: number) =>
  diff > 0.005 ? `${Math.round(diff * 100)} % sobre la referencia` : diff < -0.005 ? `${Math.round(-diff * 100)} % bajo la referencia` : "igual a la referencia";

/* ---------- La lista ---------- */

/** La convocatoria elegida: la de la URL o, en pantallas anchas, la primera. */
export function useConvocatoria(lista: ConvocatoriaVista[]) {
  const { param, poner } = useFolio();
  const ancho = useAncho();
  const id = param("convocatoria") ?? (ancho ? lista[0]?.id : undefined);
  return { actual: lista.find((item) => item.id === id), elegir: (id: string) => poner("convocatoria", id) };
}

export function FilaConvocatoria({
  convocatoria,
  selected,
  onClick,
  right,
  bloqueo,
}: {
  convocatoria: ConvocatoriaVista;
  selected: boolean;
  onClick: () => void;
  right?: ReactNode;
  /** Por qué no se puede elegir ninguna de sus ofertas, si es así. */
  bloqueo?: string;
}) {
  const n = convocatoria.ofertas.length;
  const abierta = convocatoria.status === "abierta";
  return (
    <li>
      <FilaLista
        icon={Gavel}
        tone={bloqueo ? "alerta" : abierta && n > 0 ? "espera" : "neutral"}
        title={tituloConvocatoria(convocatoria)}
        sub={
          bloqueo
            ? `${cuantasOfertas(n)} y ninguna se puede elegir. ${cerrar(bloqueo)}`
            : abierta
              ? `${cuantasOfertas(n)}. Cierra el ${dateShort(convocatoria.closes)}`
              : `${cuantasOfertas(n)}. Ya tiene oferta elegida`
        }
        selected={selected}
        onClick={onClick}
        right={right ?? <span className="num block text-[15px] font-semibold text-tinta">{money(convocatoria.estimate)}</span>}
      />
    </li>
  );
}

/* ---------- Elegir la oferta ---------- */

const area =
  "w-full resize-none rounded-2xl bg-white px-4 py-3 text-[15px] leading-snug text-tinta ring-1 ring-inset ring-linea outline-none transition-shadow duration-200 placeholder:text-humo hover:ring-humo focus:ring-2 focus:ring-tinta";

/** El botón de cada oferta: elegirla, elegirla con justificación o, si no se puede, por qué. */
function Elegir({ convocatoria, oferta, barata, onElegir }: { convocatoria: ConvocatoriaVista; oferta: OfertaVista; barata: boolean; onElegir: (motivo?: string) => void }) {
  const { view } = usePortal();
  const [escribiendo, setEscribiendo] = useState(false);
  const [motivo, setMotivo] = useState("");
  const nombre = corto(oferta.supplier?.name ?? "este proveedor");
  const stop = porQueNo(view, convocatoria, oferta);

  if (stop) {
    return (
      <p className="mt-2 text-[13px] leading-[1.45] text-niebla">
        <span className="font-semibold text-alerta">No se puede elegir.</span> {cerrar(stop)}
      </p>
    );
  }
  const razones = razonesParaJustificar(view, convocatoria, oferta);
  if (razones.length === 0) {
    return (
      <button type="button" onClick={() => onElegir()} className={`${button({ variant: barata ? "go" : "secondary", size: "sm" })} mt-2.5`}>
        Elegir a {nombre}
        <ArrowRight className="size-4" aria-hidden />
      </button>
    );
  }
  if (!escribiendo) {
    return (
      <div className="mt-2.5">
        <button type="button" onClick={() => setEscribiendo(true)} className={button({ variant: "secondary", size: "sm" })}>
          Elegir con justificación
        </button>
        <p className="mt-1.5 text-[13px] leading-[1.45] text-maiz-800">{cerrar(razones.join(". "))}</p>
      </div>
    );
  }
  const falta = MIN_JUSTIFICACION - motivo.trim().length;
  return (
    <form
      className="mt-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (falta <= 0) onElegir(motivo.trim());
      }}
    >
      <label htmlFor={`motivo-${oferta.id}`} className="mb-1.5 block text-[13.5px] font-medium text-tinta">
        Por qué eliges esta oferta
      </label>
      <textarea
        id={`motivo-${oferta.id}`}
        autoFocus
        rows={3}
        value={motivo}
        onChange={(event) => setMotivo(event.target.value)}
        placeholder="Entrega antes, la otra empresa no tiene inventario en la zona…"
        className={area}
      />
      <p className="mt-1.5 text-[12.5px] leading-[1.45] text-niebla">
        {cerrar(razones.join(". "))} El ordenador del gasto lee tu razón antes de firmar y queda en la historia del folio.
      </p>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <button type="submit" disabled={falta > 0} className={button({ variant: "go", size: "sm" })}>
          Elegir a {nombre}
        </button>
        <button type="button" onClick={() => setEscribiendo(false)} className={button({ variant: "ghost", size: "sm" })}>
          Cancelar
        </button>
        {falta > 0 ? <span className="text-[12.5px] text-niebla">Escribe al menos {falta} letras más.</span> : null}
      </div>
    </form>
  );
}

/** Lo que quedó después de elegir: la orden y a quién le toca. */
function Elegida({ convocatoria, view }: { convocatoria: ConvocatoriaVista; view: Vista }) {
  const asignacion = view.asignaciones.find((item) => item.convocatoria === convocatoria.id);
  const pagos = asignacion ? view.pagos.filter((pago) => pago.asignacion.id === asignacion.id) : [];
  if (!asignacion || pagos.length === 0) return null;
  const ejecutor = ejecutorDeFuente(view.emergencia.id, convocatoria.buyer);
  const firmante = firmanteDe(ejecutor)?.name ?? `Ordenador del gasto de ${actorName(ejecutor)}`;
  const firmadas = pagos.filter((pago) => pago.keys.cupo.state === "girada").length;
  return (
    <div className="mx-6 mt-5 rounded-[18px] bg-bosque-50 px-4 py-3.5 text-bosque-800">
      <p className="text-[14px] leading-[1.45] font-semibold">{cerrar(`${asignacion.assignedBy ? `${asignacion.assignedBy} eligió` : "Se eligió"} a ${pagos[0].provider?.name ?? "la empresa"}`)}</p>
      {asignacion.justificacion ? <p className="mt-1 text-[13.5px] leading-[1.45]">Con esta razón: «{cerrar(asignacion.justificacion.motivo)}»</p> : null}
      <p className="mt-1 text-[13.5px] leading-[1.45]">
        {firmadas === pagos.length
          ? `El ${minuscula(firmante)} ya firmó ${pagos.length === 1 ? "la orden" : "las órdenes"}.`
          : `${pagos.length === 1 ? "La orden queda lista y espera" : `Quedan ${pagos.length} órdenes, una por entrega, y esperan`} la firma del ${minuscula(firmante)}.`}
      </p>
      <ul className="mt-2.5 flex flex-wrap gap-2">
        {pagos.map((pago) => (
          <li key={pago.entrega.id}>
            <Link
              href={`/portal/ejecutor/pagos?folio=${pago.entrega.folio}`}
              className="num inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-3 text-[13px] font-semibold text-tinta transition-colors hover:bg-bosque-50 hover:ring-1 hover:ring-bosque-600"
            >
              {pago.entrega.folio}
              <span className="font-normal text-niebla">{money(pago.entrega.amount)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- El detalle ---------- */

/**
 * El detalle de una convocatoria. `nit` muestra solo la oferta de ese proveedor; `eligeQuien` deja elegir la oferta
 * (solo a quien compra, con la convocatoria abierta y la emergencia activa).
 */
export function DetalleConvocatoria({
  convocatoria,
  view,
  nit,
  eligeQuien,
  publicada = false,
}: {
  convocatoria: ConvocatoriaVista;
  view: Vista;
  nit?: string;
  /** El nombre de quien elige, si puede elegir. */
  eligeQuien?: string;
  /** Recién publicada: lo dice arriba. */
  publicada?: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const todas = [...convocatoria.ofertas].sort((a, b) => a.unitPrice - b.unitPrice);
  const ofertas = nit ? todas.filter((oferta) => oferta.provider === nit) : todas;
  const abierta = convocatoria.status === "abierta";
  const puedeElegir = Boolean(eligeQuien) && abierta && !nit;
  const ganadora = abierta ? undefined : view.asignaciones.find((item) => item.convocatoria === convocatoria.id)?.provider;
  const barata = todas.find((oferta) => oferta.state !== "frenada");
  const alertas = puedeElegir ? alertasDeMesa(convocatoria) : [];
  const bloqueo = puedeElegir ? sinEleccion(view, convocatoria) : undefined;
  const filas: [string, ReactNode][] = [
    ["Para", `${number(convocatoria.qty)} ${convocatoria.unit} en ${donde(convocatoria)}`],
    ["Paga", actorName(convocatoria.buyer)],
    ["Compra", actorName(ejecutorDeFuente(view.emergencia.id, convocatoria.buyer))],
    ["Referencia", `${pesos(convocatoria.refPrice)} por ${convocatoria.item.toLowerCase()}`],
  ];

  const elegir = (oferta: OfertaVista, motivo?: string) => {
    setError(null);
    const hecha = asignarOferta(view, convocatoria, oferta, eligeQuien ?? "", motivo);
    if (!hecha) setError("No se pudo elegir: la convocatoria no tiene una necesidad o un rubro reconocido, o ya no hay cupo para esta oferta.");
  };

  return (
    <div className="pb-6">
      <div className="px-6 pt-5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[14px] font-medium text-niebla">Convocatoria</span>
          <span
            className={`inline-flex h-7 items-center rounded-full px-3 text-[13px] font-semibold whitespace-nowrap ${
              abierta ? "bg-maiz-50 text-maiz-800" : ganadora ? "bg-bosque-50 text-bosque-700" : "bg-piedra text-niebla"
            }`}
          >
            {abierta ? `Abierta hasta el ${dateShort(convocatoria.closes)}` : ganadora ? "Oferta elegida" : "Cerrada"}
          </span>
        </div>
        <p className="num mt-3.5 font-display text-[40px] leading-none font-semibold tracking-[-0.045em] text-tinta">{money(convocatoria.estimate)}</p>
        <p className="mt-1.5 text-[15px] text-niebla">{tituloConvocatoria(convocatoria)}, a precio de referencia</p>
        <dl className="mt-[18px] grid gap-[9px] border-t border-dashed border-linea pt-4 text-[14.5px]">
          {filas.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-5">
              <dt className="text-niebla">{label}</dt>
              <dd className="text-right text-tinta">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2.5 text-[12.5px] leading-[1.45] text-niebla">{cerrar(convocatoria.ref.nota)}</p>
      </div>

      {publicada && abierta ? (
        <p className="mx-6 mt-5 rounded-[18px] bg-bosque-50 px-4 py-3.5 text-[14px] leading-[1.45] text-bosque-800">
          <span className="font-semibold">Publicaste la convocatoria.</span> Ya sale en la página pública y los proveedores pueden postularse. Las ofertas llegan aquí, cada una
          con su revisión.
        </p>
      ) : null}
      {!abierta && !nit ? <Elegida convocatoria={convocatoria} view={view} /> : null}

      <div className="mt-5 border-t border-dashed border-linea px-6 pt-5">
        <h3 className="flex items-center gap-2 text-[14.5px] font-semibold text-tinta">
          {nit ? "Tu oferta" : "Ofertas"}
          {!nit ? <span className="num text-[13px] font-normal text-niebla">{todas.length}</span> : null}
        </h3>
        <p className="mt-0.5 text-[13px] leading-[1.45] text-niebla">
          {nit
            ? `${cuantasOfertas(todas.length)} en total. Quien compra elige entre las que pasan la revisión.`
            : puedeElegir && todas.length > 0
              ? "De la más barata a la más cara. Elige una: su orden queda lista para que la firme el ordenador del gasto."
              : todas.length > 0
                ? "De la más barata a la más cara, con lo que encontró la revisión."
                : "Todavía nadie se postula."}
        </p>
        {bloqueo ? (
          <p className="mt-3 rounded-[16px] bg-alerta-50 px-4 py-3 text-[13.5px] leading-[1.45] text-alerta">
            <span className="font-semibold">Ninguna oferta se puede elegir.</span> {cerrar(bloqueo)} El reparto por rubro lo fija el Fondo nacional: cuando mueva plata a este
            rubro, o cuando llegue una oferta que quepa, la eliges aquí.
          </p>
        ) : null}
        {alertas.length > 0 && !bloqueo ? (
          <ul className={`${pozo} mt-3 space-y-2 px-4 py-3`}>
            {alertas.map((alerta) => (
              <li key={alerta.text} className="flex items-start gap-2.5 text-[13.5px] leading-[1.45] text-tinta">
                <StateIcon state={alerta.state} className="mt-px size-[18px] shrink-0" />
                {cerrar(alerta.text)}
              </li>
            ))}
          </ul>
        ) : null}
        {error ? (
          <p role="alert" className="mt-3 rounded-[16px] bg-alerta-50 px-4 py-3 text-[13.5px] leading-[1.45] text-alerta">
            {error}
          </p>
        ) : null}
        {ofertas.length === 0 ? (
          nit ? <p className={`${pozo} mt-3 px-4 py-4 text-[14px] text-niebla`}>No te has postulado a esta convocatoria.</p> : null
        ) : (
          <ul className="mt-2">
            {ofertas.map((oferta, index) => {
              const revision = oferta.state !== "girada" ? oferta.checks.find((check) => check.state === oferta.state)?.text : undefined;
              const name = oferta.supplier?.name ?? oferta.provider;
              const gano = ganadora !== undefined && oferta.provider === ganadora;
              return (
                <li
                  key={oferta.id}
                  className={`grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 border-b border-linea py-3.5 transition-opacity last:border-0 ${ganadora && !gano ? "opacity-55" : ""}`}
                >
                  <StateIcon state={gano ? "girada" : oferta.state} className="mt-0.5 size-[22px]" />
                  <div className="min-w-0">
                    <p className="text-[14.5px] leading-[1.3] font-semibold text-tinta">
                      {name}
                      {gano ? <span className="ml-1.5 text-[12.5px] font-medium text-bosque-700">La elegida</span> : null}
                      {!nit && !ganadora && index === 0 && todas.length > 1 ? <span className="ml-1.5 text-[12.5px] font-medium text-bosque-700">La más barata</span> : null}
                    </p>
                    <p className="mt-0.5 text-[13px] leading-[1.4] text-niebla">
                      {pesos(oferta.unitPrice)} por unidad, {diferencia(oferta.diff)}. Entrega en {oferta.days} días
                    </p>
                    {revision && !puedeElegir ? <p className={`mt-1 text-[13px] leading-[1.4] ${oferta.state === "frenada" ? "text-alerta" : "text-maiz-800"}`}>{cerrar(revision)}</p> : null}
                    {!nit && oferta.supplier ? (
                      <Link
                        href={`/portal/ejecutor/proveedores?nit=${oferta.provider}`}
                        className="mt-1 inline-flex items-center gap-1 text-[13px] font-medium text-tinta underline decoration-linea underline-offset-4 hover:decoration-tinta"
                      >
                        Ver su expediente
                      </Link>
                    ) : null}
                    {puedeElegir ? <Elegir convocatoria={convocatoria} oferta={oferta} barata={oferta.id === barata?.id} onElegir={(motivo) => elegir(oferta, motivo)} /> : null}
                  </div>
                  <span className="num text-[14.5px] font-semibold text-tinta">{money(oferta.amount)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
