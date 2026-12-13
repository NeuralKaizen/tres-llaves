"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import { Cifra } from "@/components/base/cifra";
import { Empty, PageIntro } from "@/components/base/seccion";
import { PagoFila, PagoFilaHead, pagoDate } from "@/components/emergencia/pago-fila";
import type { EmergenciaId } from "@/lib/datos";
import { useVista } from "@/lib/flujos";
import { money, number, percent, RUBRO_IDS, rubroName, type RubroId } from "@/lib/llaves";
import { CountUp } from "@/components/motion/reveal";
import type { Vista } from "@/lib/vista";
import { button, container, dot, pill, rows, sectionTitle, lead as leadClass } from "@/lib/ui";

import { ESTADOS, estadoDe, isEstado, isRubro, plain, sumaDe, type Estado } from "./derivar";
import { Barra, HASTA_EL_PIE } from "./partes";

interface Filtros {
  estado: Estado | null;
  rubro: RubroId | null;
  q: string;
}

/** El título y la frase de la lista según el estado que se filtró: cada uno dice su idea. */
const HEADS: Record<Estado | "todos", { title: string; lead: string }> = {
  todos: { title: "Todos los pagos", lead: "Del más reciente al más viejo. Cada fila lleva al viaje completo del pago, de la necesidad al giro." },
  pagada: { title: "Girados con sus tres llaves", lead: "Hubo cupo, la factura pasó las revisiones y la comunidad confirmó que llegó." },
  espera: { title: "Esperan una llave", lead: "Les falta una firma, una factura o que la junta confirme. Se giran solos cuando giren las tres." },
  frenada: { title: "Frenados antes de salir", lead: "Una regla los detuvo y ahora los decide una persona. La plata sigue en la caja." },
  rechazada: { title: "Rechazados por una persona", lead: "Una regla los frenó y coordinación decidió no pagarlos. Nunca salieron de la caja." },
};

/** Un campo de la altura de las píldoras de filtro. */
const compact =
  "h-10 w-full rounded-full bg-white px-4 text-[14px] text-tinta ring-1 ring-inset ring-linea outline-none transition-shadow placeholder:text-humo hover:ring-humo focus:ring-2 focus:ring-tinta";

const DOT: Record<Estado, string> = { pagada: dot.ok, espera: dot.espera, frenada: dot.alerta, rechazada: dot.neutral };

/** Cómo se ve cada estado sobre la franja oscura: el color dice el estado, como en todo el sitio. */
const FRANJA: Record<Estado, { bar: string; ink: string; dot: string; text: string }> = {
  pagada: { bar: "bg-bosque-600", ink: "text-white", dot: "bg-bosque-600", text: "Salieron con sus tres llaves." },
  espera: { bar: "bg-maiz-400", ink: "text-tinta", dot: "bg-maiz-400", text: "Les falta una llave. Salen solos cuando gire." },
  frenada: { bar: "bg-alerta", ink: "text-white", dot: "bg-alerta", text: "Los decide una persona. La plata sigue en la caja." },
  rechazada: { bar: "bg-white/25", ink: "text-white", dot: "bg-white/50", text: "No se pagaron. Volvieron al saldo de quien compraba." },
};

/**
 * La franja de los estados: toda la plata asignada en una barra partida por lo que le pasó, y debajo cuántos
 * pagos hay en cada estado. Cada estado lleva a la lista ya filtrada.
 */
function Estados({ view, filtros, href }: { view: Vista; filtros: Filtros; href: (estado: Estado | null) => string }) {
  const total = sumaDe(view.pagos);
  const grupos = ESTADOS.map((estado) => {
    const pagos = view.pagos.filter((pago) => estadoDe(pago) === estado.id);
    return { ...estado, count: pagos.length, amount: sumaDe(pagos) };
  });
  return (
    <section aria-labelledby="estados-titulo" className="bg-noche text-white">
      <div className={`${container} py-20 lg:py-24`}>
        <div className="max-w-[44rem]">
          <h2 id="estados-titulo" className={sectionTitle.replace("text-tinta", "text-white")}>
            En qué va cada peso
          </h2>
          <p className="mt-3 text-[clamp(1.05rem,1.35vw,1.25rem)] leading-[1.55] text-white/65">
            {money(total)} en {number(view.pagos.length)} pagos, partidos por lo que les ha pasado. Toca un estado para ver sus pagos.
          </p>
        </div>
        <div className="mt-12">
          <Barra
            grow
            className="h-24 rounded-[22px]"
            track="bg-white/5"
            gap="border-noche"
            total={total}
            label={grupos.map((grupo) => `${grupo.label}: ${number(grupo.count)} pagos por ${money(grupo.amount)}`).join(", ")}
            segments={grupos.map((grupo) => ({
              id: grupo.id,
              value: grupo.amount,
              className: FRANJA[grupo.id].bar,
              label: grupo.label,
              inside:
                grupo.amount / total >= 0.1 ? (
                  <span className={`num px-5 font-display text-[24px] font-semibold tracking-[-0.03em] ${FRANJA[grupo.id].ink}`}>{percent(grupo.amount, total)}&nbsp;%</span>
                ) : undefined,
            }))}
          />
        </div>
        <ul className="mt-10 grid grid-cols-2 border-t border-white/15 lg:grid-cols-4">
          {grupos.map((grupo, index) => {
            const active = filtros.estado === grupo.id;
            const inner = (
              <>
                <span className="flex items-center gap-2.5 text-[15px] font-medium text-white/80">
                  <span className={`size-2.5 rounded-full ${FRANJA[grupo.id].dot}`} aria-hidden />
                  {grupo.label}
                </span>
                <span className="num mt-4 block font-display text-[clamp(2.4rem,3.6vw,3.4rem)] leading-none font-semibold tracking-[-0.045em]">
                  <CountUp value={grupo.count} format={(value) => number(Math.round(value))} />
                </span>
                <span className="num mt-2 block text-[15px] text-white/70">{grupo.count ? money(grupo.amount) : "Ninguno"}</span>
                <span className="mt-4 block max-w-[16rem] text-[14px] leading-snug text-white/50">{FRANJA[grupo.id].text}</span>
              </>
            );
            return (
              <li key={grupo.id} className={`${index % 2 ? "border-l border-white/15" : ""} ${index > 1 ? "border-t border-white/15 lg:border-t-0" : ""} ${index === 2 ? "lg:border-l" : ""}`}>
                {grupo.count ? (
                  <Link
                    href={`${href(active ? null : grupo.id)}#lista`}
                    aria-current={active ? "true" : undefined}
                    className={`block h-full px-5 pt-8 pb-6 transition-colors lg:px-7 ${active ? "bg-white/[0.07]" : "hover:bg-white/[0.04]"}`}
                  >
                    {inner}
                  </Link>
                ) : (
                  <div className="h-full px-5 pt-8 pb-6 opacity-45 lg:px-7">{inner}</div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function Pagos({ id, filtros }: { id: EmergenciaId; filtros: Filtros }) {
  const view = useVista(id);
  const { emergencia, totales } = view;
  const base = `/emergencias/${emergencia.id}/pagos`;
  const [q, setQ] = useState(filtros.q);

  const href = (next: Partial<Filtros>) => {
    const merged = { estado: filtros.estado, rubro: filtros.rubro, ...next };
    const params = new URLSearchParams();
    if (merged.estado) params.set("estado", merged.estado);
    if (merged.rubro) params.set("rubro", merged.rubro);
    if (q.trim()) params.set("q", q.trim());
    const query = params.toString();
    return query ? `${base}?${query}` : base;
  };

  const term = plain(q.trim());
  const delRubro = view.pagos.filter((pago) => !filtros.rubro || pago.asignacion.rubro === filtros.rubro);
  const buscados = delRubro.filter(
    (pago) =>
      !term ||
      [pago.entrega.folio, pago.provider?.name ?? "", pago.municipio?.name ?? "", pago.asignacion.title].some((text) => plain(text).includes(term)),
  );
  const count = (estado: Estado | null) => buscados.filter((pago) => !estado || estadoDe(pago) === estado).length;
  const shown = buscados
    .filter((pago) => !filtros.estado || estadoDe(pago) === filtros.estado)
    .sort((a, b) => (pagoDate(b) ?? "").localeCompare(pagoDate(a) ?? "") || b.entrega.folio.localeCompare(a.entrega.folio));
  const head = HEADS[filtros.estado ?? "todos"];
  const rubros = RUBRO_IDS.filter((rubro) => view.pagos.some((pago) => pago.asignacion.rubro === rubro));

  return (
    <div className={HASTA_EL_PIE}>
      <div className={container}>
      <PageIntro
        title="Cada pago y en qué va"
        lead={`${number(view.pagos.length)} pagos, cada uno con un folio común: el mismo para quien compra, para el proveedor, para SECOP y para ti. Ninguno sale sin cupo, datos y recibido.`}
        aside={
          <Cifra label="Girado con sus tres llaves" value={totales.girado} note={`${percent(totales.girado, totales.asignado)} % de ${money(totales.asignado)} asignados`} />
        }
      />
      </div>

      <Estados view={view} filtros={filtros} href={(estado) => href({ estado })} />

      <section id="lista" aria-labelledby="lista-titulo" className="scroll-mt-36 bg-white">
      <div className={`${container} py-20 lg:py-24`}>
      <div className="mb-10 max-w-[44rem]">
        <h2 id="lista-titulo" className={sectionTitle}>
          {head.title}
        </h2>
        <p className={`mt-3 ${leadClass}`}>{head.lead}</p>
      </div>
      <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
        <nav aria-label="Filtrar por estado" className="flex flex-wrap gap-2">
          <Link href={href({ estado: null })} scroll={false} replace aria-current={!filtros.estado ? "page" : undefined} className={pill(!filtros.estado)}>
            Todos <span className="num opacity-60">{number(count(null))}</span>
          </Link>
          {ESTADOS.map((estado) => (
            <Link
              key={estado.id}
              href={href({ estado: estado.id })}
              scroll={false}
              replace
              aria-current={filtros.estado === estado.id ? "page" : undefined}
              className={pill(filtros.estado === estado.id)}
            >
              <span className={`size-2 rounded-full ${DOT[estado.id]}`} aria-hidden />
              {estado.label} <span className="num opacity-60">{number(count(estado.id))}</span>
            </Link>
          ))}
        </nav>
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="sr-only" htmlFor="pagos-rubro">
            Rubro
          </label>
          <select
            id="pagos-rubro"
            className={`${compact} cursor-pointer pr-10 sm:w-48`}
            value={filtros.rubro ?? ""}
            onChange={(event) => {
              const value = event.target.value;
              window.history.replaceState(null, "", href({ rubro: isRubro(value) ? value : null }));
            }}
          >
            <option value="">Todos los rubros</option>
            {rubros.map((rubro) => (
              <option key={rubro} value={rubro}>
                {rubroName(rubro)}
              </option>
            ))}
          </select>
          <div className="relative sm:w-60">
            <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-niebla" aria-hidden />
            <label className="sr-only" htmlFor="pagos-buscar">
              Buscar por folio, proveedor o municipio
            </label>
            <input
              id="pagos-buscar"
              type="search"
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="Folio, empresa o municipio"
              className={`${compact} pl-10`}
            />
          </div>
        </div>
      </div>

      <div className="mt-10">
        {shown.length ? (
          <>
            <PagoFilaHead />
            <ul className={rows}>
              {shown.map((pago) => (
                <PagoFila key={pago.entrega.id} pago={pago} />
              ))}
            </ul>
            <p className="mt-6 text-[14px] text-niebla">
              {shown.length === 1 ? "Un pago" : `${number(shown.length)} pagos`} por {money(sumaDe(shown))}.
            </p>
          </>
        ) : (
          <Empty
            title={term ? `Ningún pago coincide con «${q.trim()}»` : "No hay pagos en este estado"}
            action={
              <Link href={base} onClick={() => setQ("")} className={button({ variant: "secondary", size: "sm" })}>
                Ver todos los pagos
              </Link>
            }
          >
            {term ? "Busca por el folio (TL-TER-0103), el nombre del proveedor o el municipio." : "Prueba con otro estado o con otro rubro."}
          </Empty>
        )}
      </div>
      </div>
      </section>
    </div>
  );
}

function PagosConUrl({ id }: { id: EmergenciaId }) {
  const params = useSearchParams();
  const estado = params.get("estado");
  const rubro = params.get("rubro");
  return <Pagos id={id} filtros={{ estado: isEstado(estado) ? estado : null, rubro: isRubro(rubro) ? rubro : null, q: params.get("q") ?? "" }} />;
}

/** Todos los pagos de una emergencia, con filtros por estado y rubro en la URL y un buscador. */
export function PagosPublicos({ id }: { id: EmergenciaId }) {
  return (
    <Suspense fallback={<Pagos id={id} filtros={{ estado: null, rubro: null, q: "" }} />}>
      <PagosConUrl id={id} />
    </Suspense>
  );
}
