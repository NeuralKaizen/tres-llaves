"use client";

// El inicio del ejecutor: una tarjeta por cada pregunta que se hace. Qué le toca hoy (el recibo de la orden por
// firmar y las convocatorias con ofertas), dónde falta en el territorio, cuánto cupo le queda, en qué van sus
// pagos y a quién le compra. Cada tarjeta lleva a su sección. Las piezas son las de la portada: el recibo de "Así
// viaja un peso", la maqueta de papel y la lista de frenados antes de salir.

import { ArrowRight, ArrowUpRight, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";

import { PHASE_TONE, StateIcon } from "@/components/base/llaves";
import { porMunicipio } from "@/components/publico/derivar";
import { KEYS, money, number, pesos } from "@/lib/llaves";
import { firmanteDe } from "@/lib/portal/cuentas";
import { cerrar, convocatoriasDe, cupoDe, minuscula, pagosDe, pendientesDe, proveedorDe, sinEleccion, type Pendiente } from "@/lib/portal/modelo";
import { blockTitle, button, card, dot } from "@/lib/ui";
import { providerRoom, type ConvocatoriaVista, type Pago } from "@/lib/vista";

import { corto, tituloConvocatoria } from "./convocatoria";
import { MapaPapel, type Alfiler } from "./mapa-papel";
import { Encabezado, usePortal } from "./shell";

const pct = (value: number) => Math.round(value * 100);
const cuantas = (n: number, una: string, varias: string) => (n === 1 ? una : `${number(n)} ${varias}`);
const mayuscula = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** El título de una tarjeta y, a la derecha, el enlace a su sección. */
function Titulo({ id, children, href, enlace }: { id: string; children: ReactNode; href?: string; enlace?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 id={id} className={blockTitle}>
        {children}
      </h2>
      {href && enlace ? (
        <Link href={href} className="inline-flex items-center gap-1 text-[14px] font-medium whitespace-nowrap text-niebla transition-colors hover:text-tinta">
          {enlace}
          <ArrowUpRight className="size-[15px]" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}

/** Una cifra grande con su línea debajo. */
function Cifra({ value, children }: { value: string; children: ReactNode }) {
  return (
    <p className="mt-4">
      <span className="num block font-display text-[40px] leading-none font-semibold tracking-[-0.04em] text-tinta">{value}</span>
      <span className="mt-2 block text-[14.5px] text-niebla">{children}</span>
    </p>
  );
}

/* ---------- Dónde falta ---------- */

/** Una fila de la lista de municipios: quieta en el inicio, botón en Necesidades. */
function Fila({ elegible, elegido, onClick, children }: { elegible: boolean; elegido: boolean; onClick: () => void; children: ReactNode }) {
  if (!elegible) return <div className="py-[11px]">{children}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={elegido}
      className={`-mx-3 my-1 block w-[calc(100%+24px)] rounded-[14px] px-3 py-2.5 text-left transition-colors ${elegido ? "bg-papel ring-1 ring-linea ring-inset" : "hover:bg-papel"}`}
    >
      {children}
    </button>
  );
}

/** Lo que falta en cada municipio, en lista y en el mapa. Con `onElegir`, cada municipio es un botón que filtra lo
 * de abajo (en Necesidades); sin él, la lista solo resalta su alfiler (en el inicio). */
export function DondeFalta({ className, seleccion, onElegir }: { className: string; seleccion?: string; onElegir?: (id: string | null) => void }) {
  const { view } = usePortal();
  const [encima, setActivo] = useState<string>();
  const activo = encima ?? seleccion;
  const activa = view.emergencia.status === "activa";
  const municipios = useMemo(
    () =>
      porMunicipio(view)
        .map(({ municipio, necesidades, coverage }) => {
          const falta = coverage >= 0.995 ? 0 : Math.max(1, 100 - pct(coverage));
          const sinCompra = necesidades.filter((necesidad) => necesidad.pending > 0).sort((a, b) => b.pending - a.pending);
          const abiertas = necesidades.filter((necesidad) => necesidad.open > 0);
          const lista = (items: typeof necesidades, cuanto: (item: (typeof necesidades)[number]) => number) =>
            items
              .slice(0, 2)
              .map((item) => `${number(cuanto(item))} ${item.unit}`)
              .join(" y ");
          const que = sinCompra.length
            ? `Sin comprar: ${lista(sinCompra, (item) => item.pending)}`
            : abiertas.length
              ? `En convocatoria: ${lista(abiertas, (item) => item.open)}`
              : "Todo lo que pidió tiene compra";
          return { municipio, coverage, falta, que, familias: Math.max(0, ...necesidades.map((necesidad) => necesidad.families)) };
        })
        .sort((a, b) => a.coverage - b.coverage),
    [view],
  );
  const alfileres = useMemo<Alfiler[]>(
    () =>
      municipios.map(({ municipio, falta }) => ({
        id: municipio.id,
        name: municipio.name,
        texto: falta ? (activa ? `Falta el ${falta} %` : `${falta} % sin comprar`) : "Cubierto",
        tone: falta ? "alerta" : "ok",
      })),
    [municipios, activa],
  );

  return (
    <section aria-labelledby="t-donde" className={`${card} grid overflow-hidden md:grid-cols-[296px_minmax(0,1fr)] ${className}`}>
      <div className="p-6">
        <Titulo id="t-donde" href={onElegir ? undefined : "/portal/ejecutor/necesidades"} enlace="Necesidades">
          Dónde falta
        </Titulo>
        <p className="mt-1 text-[14px] leading-[1.45] text-niebla">
          {onElegir ? "Elige un municipio para ver qué le falta y sus convocatorias." : "Lo que pidió cada municipio y cuánto ya tiene compra."}
        </p>
        <ul className="mt-4 border-b border-linea">
          {municipios.map(({ municipio, coverage, falta, que, familias }) => (
            <li
              key={municipio.id}
              onMouseEnter={() => setActivo(municipio.id)}
              onMouseLeave={() => setActivo(undefined)}
              className={`border-t border-linea transition-opacity duration-200 ${activo && activo !== municipio.id ? "opacity-55" : ""}`}
            >
              <Fila elegible={Boolean(onElegir)} elegido={seleccion === municipio.id} onClick={() => onElegir?.(seleccion === municipio.id ? null : municipio.id)}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0">
                  <span className="text-[15px] font-semibold text-tinta">{municipio.name}</span>
                  <span className="ml-1.5 text-[12.5px] whitespace-nowrap text-niebla">{number(familias)} familias</span>
                </p>
                <span className={`text-[13px] whitespace-nowrap ${falta ? "text-alerta" : "text-bosque-700"}`}>{falta ? `Falta el ${falta} %` : "Cubierto"}</span>
              </div>
              <div className="mt-[7px] h-1 overflow-hidden rounded-full bg-piedra">
                <div className="h-full rounded-full bg-tinta" style={{ width: `${pct(Math.min(coverage, 1))}%` }} />
              </div>
              <p className="mt-1.5 text-[12.5px] leading-[1.4] text-niebla">{que}.</p>
              </Fila>
            </li>
          ))}
        </ul>
      </div>
      <MapaPapel emergencia={view.emergencia.id} alfileres={alfileres} activo={activo} className="min-h-[360px]" />
    </section>
  );
}

/* ---------- Te toca ---------- */

/** La convocatoria con ofertas más urgente, con la forma del recibo: cuánto vale, las ofertas y el botón para elegir. */
function PorElegir({ convocatoria }: { convocatoria: ConvocatoriaVista }) {
  const { view, cuenta } = usePortal();
  const ofertas = [...convocatoria.ofertas].sort((a, b) => a.unitPrice - b.unitPrice);
  const firmante = firmanteDe(cuenta.actor ?? "")?.name;
  const bloqueo = sinEleccion(view, convocatoria);
  return (
    <article className={`${card} recibo-borde p-6 pb-9`}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[14px] font-medium text-niebla">Convocatoria</span>
        <span
          className={`inline-flex h-7 items-center rounded-full px-3 text-[13px] font-semibold whitespace-nowrap ${bloqueo ? "bg-alerta-50 text-alerta" : "bg-maiz-50 text-maiz-800"}`}
        >
          {bloqueo ? "No se puede elegir" : "Elige la oferta"}
        </span>
      </div>
      <p className="num mt-3.5 font-display text-[40px] leading-none font-semibold tracking-[-0.045em] text-tinta">{money(convocatoria.estimate)}</p>
      <p className="mt-1.5 text-[15px] text-niebla">{tituloConvocatoria(convocatoria)}, a precio de referencia</p>
      <ul className="mt-[18px] border-t border-dashed border-linea pt-1.5">
        {ofertas.slice(0, 3).map((oferta) => (
          <li key={oferta.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 py-2.5">
            <StateIcon state={oferta.state} className="mt-px size-5" />
            <span className="min-w-0">
              <span className="block truncate text-[14.5px] leading-[1.3] font-semibold text-tinta">{corto(oferta.supplier?.name ?? "Empresa sin inscribir")}</span>
              <span className="block text-[13px] leading-[1.4] text-niebla">
                {pesos(oferta.unitPrice)} por unidad, entrega en {oferta.days} días
              </span>
            </span>
            <span className="num text-[14.5px] font-semibold text-tinta">{money(oferta.amount)}</span>
          </li>
        ))}
      </ul>
      {ofertas.length > 3 ? <p className="text-[13px] text-niebla">{cuantas(ofertas.length - 3, "Una oferta más", "ofertas más")}.</p> : null}
      {bloqueo ? (
        <p className="mt-4 rounded-[16px] bg-alerta-50 px-4 py-3 text-[13.5px] leading-[1.45] text-alerta">
          <span className="font-semibold">Ninguna se puede elegir.</span> {cerrar(bloqueo)}
        </p>
      ) : (
        <>
          <Link href={`/portal/ejecutor/convocatorias?convocatoria=${convocatoria.id}`} className={`${button({ variant: "go", size: "md" })} mt-4 w-full`}>
            Elegir la oferta
            <ArrowRight className="size-4" aria-hidden />
          </Link>
          <p className="mt-2.5 text-center text-[13px] leading-[1.45] text-niebla">
            La orden de la que elijas la firma {firmante ? `el ${minuscula(firmante)}` : "tu ordenador del gasto"}.
          </p>
        </>
      )}
    </article>
  );
}

/** Las órdenes que ya armaste y esperan la firma del ordenador del gasto. */
function EsperanFirma({ firmas }: { firmas: Pendiente[] }) {
  const { cuenta } = usePortal();
  const firmante = firmanteDe(cuenta.actor ?? "")?.name;
  return (
    <section aria-labelledby="t-firma" className={`${card} px-5 pt-4 pb-1.5`}>
      <h3 id="t-firma" className="flex items-center gap-2 text-[15px] font-semibold text-tinta">
        Esperan la firma
        <span className="num grid h-6 min-w-6 place-items-center rounded-full bg-piedra px-2 text-[12.5px] font-semibold text-niebla">{firmas.length}</span>
      </h3>
      <p className="mt-0.5 text-[13px] leading-[1.45] text-niebla">
        Las firma {firmante ? `el ${minuscula(firmante)}` : "tu ordenador del gasto"}. Hasta entonces no gira la llave de Cupo.
      </p>
      <ul className="mt-1.5">
        {firmas.map((item) => (
          <li key={item.id} className="border-t border-linea first:border-0">
            <Link href={`/portal/ejecutor/pagos?folio=${item.folio}`} className="-mx-2 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 rounded-[12px] px-2 py-3 transition-colors hover:bg-papel">
              <span className="min-w-0">
                <span className="block truncate text-[14.5px] leading-[1.3] font-semibold text-tinta">{item.titulo}</span>
                <span className="num block text-[13px] text-niebla">{item.folio}</span>
              </span>
              <span className="num self-center text-[14.5px] font-semibold text-tinta">{item.monto !== undefined ? money(item.monto) : null}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TeToca({ pendientes, className }: { pendientes: Pendiente[]; className: string }) {
  const { view, cuenta, cerrada } = usePortal();
  // Primero las que tienen una oferta que se puede elegir.
  const convocatorias = convocatoriasDe(view, cuenta)
    .filter((convocatoria) => convocatoria.ofertas.length > 0)
    .sort((a, b) => Number(Boolean(sinEleccion(view, a))) - Number(Boolean(sinEleccion(view, b))));
  const [primera, ...otras] = convocatorias;
  const firmas = pendientes.filter((item) => !item.tuyo && item.kind === "orden");

  return (
    <section aria-labelledby="t-toca" className={`flex flex-col gap-3 ${className}`}>
      <div className="px-1 pt-1">
        <Titulo id="t-toca" href="/portal/ejecutor/convocatorias" enlace="Convocatorias">
          Te toca
        </Titulo>
      </div>
      {primera && !cerrada ? (
        <PorElegir convocatoria={primera} />
      ) : (
        <div className={`${card} p-6`}>
          <p className="text-[15px] font-semibold text-tinta">No tienes ofertas por elegir</p>
          <p className="mt-1 text-[14px] leading-[1.45] text-niebla">Cuando una empresa se postule a tus convocatorias, la eliges aquí.</p>
          {cerrada ? null : (
            <Link href="/portal/ejecutor/necesidades" className={`${button({ variant: "secondary", size: "sm" })} mt-4`}>
              Publicar una convocatoria
            </Link>
          )}
        </div>
      )}
      {otras.length > 0 && !cerrada ? (
        <ul className={`${card} px-5 py-1.5`} aria-label="Otras convocatorias con ofertas">
          {otras.map((convocatoria) => {
            const barata = [...convocatoria.ofertas].sort((a, b) => a.unitPrice - b.unitPrice)[0];
            const bloqueo = sinEleccion(view, convocatoria);
            return (
              <li key={convocatoria.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 border-b border-linea py-3.5 last:border-0">
                <p className="text-[14.5px] leading-[1.3] font-semibold text-tinta">{tituloConvocatoria(convocatoria)}</p>
                <p className="num text-right font-display text-[17px] font-semibold tracking-[-0.02em] text-tinta">{money(convocatoria.estimate)}</p>
                {bloqueo ? (
                  <p className="text-[13px] leading-[1.4] text-alerta">
                    {cuantas(convocatoria.ofertas.length, "Una oferta", "ofertas")} y ninguna se puede elegir. {cerrar(bloqueo)}
                  </p>
                ) : (
                  <p className="text-[13px] leading-[1.4] text-niebla">
                    {cuantas(convocatoria.ofertas.length, "Una oferta", "ofertas")}. La más barata: {corto(barata.supplier?.name ?? "un proveedor")}, {pesos(barata.unitPrice)} por{" "}
                    {convocatoria.item.toLowerCase()}.
                  </p>
                )}
                <Link
                  href={`/portal/ejecutor/convocatorias?convocatoria=${convocatoria.id}`}
                  className="inline-flex items-center gap-1 self-center text-[13.5px] font-semibold whitespace-nowrap text-tinta hover:underline hover:underline-offset-4"
                >
                  {bloqueo ? "Ver" : "Elegir"}
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
      {firmas.length > 0 ? <EsperanFirma firmas={firmas} /> : null}
    </section>
  );
}

/* ---------- Tu cupo ---------- */

export function TuCupo({ className, enlace = true }: { className: string; enlace?: boolean }) {
  const { view, cuenta } = usePortal();
  const { total, tramos } = useMemo(() => cupoDe(view, cuenta.actor ?? ""), [view, cuenta.actor]);
  const partes = [
    { label: "Girado", value: total.girado, color: "bg-bosque-700" },
    { label: "Espera una llave", value: total.espera, color: "bg-maiz-400" },
    { label: "Frenado", value: total.frenado, color: "bg-alerta" },
    { label: "Libre", value: total.libre, color: "bg-piedra" },
  ];
  return (
    <section aria-labelledby="t-cupo" className={`${card} p-6 ${className}`}>
      <Titulo id="t-cupo" href={enlace ? "/portal/ejecutor/cupo" : undefined} enlace="Ver el cupo">
        Tu cupo
      </Titulo>
      <Cifra value={money(total.libre)}>libres de {money(total.delegado)}</Cifra>
      <div className="mt-4 flex h-2.5 gap-[3px]" aria-hidden>
        {partes
          .filter((parte) => parte.value > 0)
          .map((parte) => (
            <span key={parte.label} className={`h-full rounded-[3px] ${parte.color}`} style={{ flex: parte.value }} />
          ))}
      </div>
      <dl className="mt-3.5 grid gap-[7px] text-[13.5px]">
        {partes.map((parte) => (
          <div key={parte.label} className="flex items-center gap-2">
            <span className={`size-2 shrink-0 rounded-full ${parte.color} ${parte.label === "Libre" ? "ring-1 ring-humo ring-inset" : ""}`} aria-hidden />
            <dt className="text-tinta">{parte.label}</dt>
            <dd className="num ml-auto font-semibold text-tinta">{money(parte.value)}</dd>
          </div>
        ))}
      </dl>
      {tramos.length > 1 ? (
        <dl className="mt-4 grid gap-2.5 border-t border-linea pt-3.5 text-[13.5px]">
          {tramos.map((tramo) => (
            <div key={tramo.actor} className="flex justify-between gap-3">
              <dt className="text-niebla">{tramo.actor === cuenta.actor ? "Recursos propios" : tramo.nombre}</dt>
              <dd className="num font-semibold whitespace-nowrap text-tinta">
                {money(tramo.libre)} de {money(tramo.delegado)}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </section>
  );
}

/* ---------- Pagos ---------- */

const ORDEN_FASE = { pagada: 0, espera: 1, frenada: 2 } as const;

function PagosResumen({ pagos, className }: { pagos: Pago[]; className: string }) {
  const vivos = pagos.filter((pago) => !pago.rejected);
  const girados = vivos.filter((pago) => pago.phase === "pagada").length;
  const espera = vivos.filter((pago) => pago.phase === "espera").length;
  const frenados = vivos
    .filter((pago) => pago.phase === "frenada")
    .map((pago) => {
      const key = KEYS.find((item) => pago.keys[item.id].state === "frenada");
      return { pago, key, razon: key ? pago.keys[key.id].checks.find((check) => check.state === "frenada")?.text : undefined };
    });
  // Quién destraba cada freno: nadie lo suelta a mano, lo corrige quien tiene el documento que no cuadra
  const deDatos = frenados.every((freno) => freno.key?.id === "datos");
  const quienes = [...new Set(frenados.map((freno) => corto(proveedorDe(freno.pago))))];
  const regla = deDatos
    ? `Nadie los puede soltar a mano: salen cuando ${quienes.join(" y ")} ${quienes.length > 1 ? "corrijan sus facturas" : "corrija la factura"}.`
    : "Nadie los puede soltar a mano: cada uno sale cuando se corrige lo que lo frenó.";
  const puntos = [...vivos].sort((a, b) => ORDEN_FASE[a.phase] - ORDEN_FASE[b.phase]);
  return (
    <section aria-labelledby="t-pagos" className={`${card} p-6 ${className}`}>
      <Titulo id="t-pagos" href="/portal/ejecutor/pagos" enlace={`Ver los ${pagos.length}`}>
        Pagos
      </Titulo>
      <Cifra value={number(girados)}>de {cuantas(vivos.length, "un pago girado", "girados")}</Cifra>
      <div className="mt-4 flex flex-wrap gap-[5px]" role="img" aria-label={`${girados} girados, ${espera} esperan y ${frenados.length} frenados`}>
        {puntos.map((pago) => (
          <span key={pago.entrega.id} className={`size-3 rounded-full ${dot[PHASE_TONE[pago.phase]]}`} title={pago.entrega.folio} />
        ))}
      </div>
      {frenados.length > 0 ? (
        <>
          <ul className="mt-[18px] border-t border-linea">
            {frenados.slice(0, 3).map(({ pago, key, razon }) => (
              <li key={pago.entrega.id} className="pt-3">
                <div className="flex justify-between gap-3 text-[14px]">
                  <span className="num font-semibold text-tinta">
                    {pago.entrega.folio} frenó {key?.name ?? "una llave"}
                  </span>
                  <span className="num text-tinta">{money(pago.entrega.amount)}</span>
                </div>
                {razon ? <p className="mt-0.5 text-[13px] leading-[1.4] text-niebla">{razon.endsWith(".") ? razon : `${razon}.`}</p> : null}
              </li>
            ))}
          </ul>
          <p className="mt-3.5 rounded-[14px] bg-alerta-50 px-3 py-2.5 text-[13px] leading-[1.4] text-alerta">{regla}</p>
        </>
      ) : (
        <p className="mt-[18px] border-t border-linea pt-3.5 text-[13.5px] text-niebla">Ningún pago está frenado.</p>
      )}
    </section>
  );
}

/* ---------- Proveedores ---------- */

function Proveedores({ pagos, className }: { pagos: Pago[]; className: string }) {
  const { view } = usePortal();
  const lista = useMemo(() => {
    const porNit = new Map<string, { nit: string; amount: number; frenados: number }>();
    for (const pago of pagos) {
      const nit = pago.asignacion.provider;
      const actual = porNit.get(nit) ?? { nit, amount: 0, frenados: 0 };
      if (!pago.rejected) actual.amount += pago.entrega.amount;
      if (!pago.rejected && pago.phase === "frenada") actual.frenados += 1;
      porNit.set(nit, actual);
    }
    return [...porNit.values()]
      .flatMap((item) => {
        const provider = view.providers.find((candidate) => candidate.nit === item.nit);
        return provider ? [{ ...item, provider, room: providerRoom(provider, view) }] : [];
      })
      .sort((a, b) => b.amount - a.amount);
  }, [pagos, view]);
  if (lista.length === 0) return null;
  const total = lista.reduce((sum, item) => sum + item.amount, 0);
  const top = lista.slice(0, 3).reduce((sum, item) => sum + item.amount, 0);
  const max = lista[0].amount;
  const limpias = lista.every((item) => item.provider.checks.every((check) => check.state === "girada"));
  return (
    <section aria-labelledby="t-prov" className={`${card} grid gap-8 p-6 lg:grid-cols-[260px_minmax(0,1fr)] ${className}`}>
      <div className="flex flex-col">
        <Titulo id="t-prov" href="/portal/ejecutor/proveedores" enlace={`Ver los ${lista.length}`}>
          Proveedores
        </Titulo>
        <Cifra value={number(lista.length)}>{lista.length === 1 ? "empresa te vende" : "empresas te venden"}</Cifra>
        {lista.length > 3 ? <p className="mt-2.5 text-[14.5px] leading-[1.45] text-niebla">Las 3 primeras se llevan el {pct(top / total)} % de lo que compraste.</p> : null}
        <p className="mt-auto flex items-start gap-2 pt-4 text-[13.5px] leading-[1.45] text-niebla">
          <ShieldCheck className={`mt-px size-4 shrink-0 ${limpias ? "text-bosque-700" : "text-maiz-800"}`} aria-hidden />
          {limpias ? "Todas pasaron RUES, DIAN, sanciones y su historia en SECOP." : "Hay empresas con revisiones por resolver."}
        </p>
      </div>
      <ul className="grid content-start gap-x-7 gap-y-[18px] sm:grid-cols-2 xl:grid-cols-3">
        {lista.map(({ nit, provider, amount, frenados, room }) => (
          <li key={nit}>
            <Link href={`/portal/ejecutor/proveedores?nit=${nit}`} className="-m-2 block rounded-[14px] p-2 transition-colors hover:bg-papel">
            <div className="flex items-baseline justify-between gap-3 text-[14px]">
              <span className="leading-[1.3] font-semibold text-tinta">{corto(provider.name)}</span>
              <span className="num font-semibold whitespace-nowrap text-tinta">{money(amount)}</span>
            </div>
            <div className="mt-1.5 h-1 rounded-full bg-piedra">
              <div className={`h-full rounded-full ${frenados ? "bg-alerta" : "bg-tinta"}`} style={{ width: `${(amount / max) * 100}%` }} />
            </div>
            <p className="num mt-1.5 text-[12.5px] text-niebla">
              {frenados ? <span className="font-semibold text-alerta">{cuantas(frenados, "Una factura frenada", "facturas frenadas")}. </span> : null}
              Tope: {money(room.assigned)} de {money(room.cap)}
            </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------- La página ---------- */

/** El Hoy de quien compra. La portada del ordenador del gasto es otra: lo que espera su firma (`por-firmar.tsx`). */
export function InicioEjecutor() {
  const { view, cuenta, nit } = usePortal();
  const pendientes = useMemo(() => pendientesDe(view, cuenta, nit), [view, cuenta, nit]);
  const pagos = useMemo(() => pagosDe(view, cuenta, nit), [view, cuenta, nit]);

  const tuyos = pendientes.filter((item) => item.tuyo);
  const convocatorias = tuyos.filter((item) => item.kind === "convocatoria").length;
  const esperas = pendientes.filter((item) => !item.tuyo);
  const aQuien = [...new Set(esperas.map((item) => (item.kind === "recibido" ? "a la junta" : item.kind === "factura" ? "al proveedor" : "al ordenador del gasto")))];

  const title = tuyos.length === 0 ? "No tienes nada pendiente" : tuyos.length === 1 ? "Tienes una cosa por hacer" : `Tienes ${tuyos.length} cosas por hacer`;
  const partes = [convocatorias ? cuantas(convocatorias, "una convocatoria con ofertas por elegir", "convocatorias con ofertas por elegir") : null].filter(Boolean);
  const lead = [
    partes.length ? `${mayuscula(partes.join(" y "))}.` : null,
    esperas.length ? `${esperas.length === 1 ? "Otro pago espera" : `Otros ${esperas.length} pagos esperan`} ${aQuien.length > 1 ? `${aQuien.slice(0, -1).join(", ")} o ${aQuien.at(-1)}` : aQuien[0]}.` : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <Encabezado
        title={title}
        lead={lead || undefined}
        actions={
          <Link href={`/emergencias/${view.emergencia.id}`} className={button({ variant: "secondary", size: "sm" })}>
            Ver la página pública
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        }
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.12fr)]">
        <DondeFalta className="md:col-span-2 xl:col-start-1 xl:row-start-1" />
        <TeToca pendientes={pendientes} className="md:col-span-2 xl:col-span-1 xl:col-start-3 xl:row-span-2 xl:row-start-1" />
        <TuCupo className="xl:col-start-1 xl:row-start-2" />
        <PagosResumen pagos={pagos} className="xl:col-start-2 xl:row-start-2" />
        <Proveedores pagos={pagos} className="md:col-span-2 xl:col-span-3" />
      </div>
    </>
  );
}
