"use client";

import { HandHeart } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { Cifra } from "@/components/base/cifra";
import { Empty, PageIntro } from "@/components/base/seccion";
import { RUBRO_ICONS } from "@/components/rubro-icon";
import type { EmergenciaId } from "@/lib/datos";
import { useVista } from "@/lib/flujos";
import { dateShort, number, percent, RUBRO_IDS, rubroName, type RubroId } from "@/lib/llaves";
import { button, chip, container, pill } from "@/lib/ui";
import type { NecesidadVista } from "@/lib/vista";

import { isRubro, porMunicipio, type MunicipioVista } from "./derivar";
import { Barra, Capitulo, Dato, HASTA_EL_PIE } from "./partes";

const HATCH = "bg-[repeating-linear-gradient(135deg,var(--color-humo)_0_4px,transparent_4px_8px)]";

/** "A, B y C". */
const joinY = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} y ${items.at(-1)}`);

/** Un pedido del territorio con quién lo compra, de dónde salió y cuánto falta. */
function Pedido({ necesidad, emergencia, active }: { necesidad: NecesidadVista; emergencia: EmergenciaId; active: boolean }) {
  const Icon = RUBRO_ICONS[necesidad.rubro];
  const covered = Math.min(necesidad.covered, necesidad.qty);
  const open = Math.min(necesidad.open, necesidad.qty - covered);
  const done = necesidad.pending === 0 && open === 0;
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-4 py-6 md:grid-cols-[auto_minmax(0,1.1fr)_minmax(0,1fr)_15rem] md:items-center md:gap-x-7 md:px-3">
      <span className="grid size-11 place-items-center self-start rounded-2xl bg-piedra text-tinta md:self-center" aria-hidden>
        <Icon className="size-5" strokeWidth={1.8} />
      </span>
      <span className="min-w-0">
        <span className="block text-[16.5px] font-semibold text-tinta">{rubroName(necesidad.rubro)}</span>
        <span className="block text-[14.5px] text-tinta">
          {number(necesidad.qty)} {necesidad.unit} para {number(necesidad.families)} familias
        </span>
        <span className="block text-[13.5px] text-niebla">Pedido el {dateShort(necesidad.date)}</span>
      </span>
      <span className="col-span-2 min-w-0 md:col-span-1">
        <Barra
          className="h-2.5 rounded-full"
          total={necesidad.qty}
          label={`${percent(covered, necesidad.qty)} % asignado, ${number(open)} en convocatoria, ${number(necesidad.pending)} sin cubrir`}
          segments={[
            { id: "asignado", value: covered, className: "bg-tinta", label: "Asignado" },
            { id: "convocatoria", value: open, className: HATCH, label: "En convocatoria" },
          ]}
        />
        <span className="mt-2 block text-[13.5px] text-niebla">
          {percent(covered, necesidad.qty)} % asignado
          {open > 0 ? `, ${number(open)} en convocatoria` : ""}
        </span>
        <span className="mt-1 block text-[13.5px] text-tinta">
          {necesidad.coveredBy.length ? `Lo compra ${joinY(necesidad.coveredBy)}` : <span className="text-niebla">Nadie lo compra todavía</span>}
        </span>
      </span>
      <span className="col-span-2 flex flex-wrap items-center gap-3 md:col-span-1 md:flex-col md:items-end md:gap-2.5">
        {done ? (
          <span className={chip("neutral")}>Cubierto</span>
        ) : necesidad.pending > 0 ? (
          <>
            <span className="text-[15px] text-tinta">
              <span className="num font-semibold">{number(necesidad.pending)}</span> sin cubrir
            </span>
            {active ? (
              <Link href={`/aportar?emergencia=${emergencia}&necesidad=${necesidad.id}`} className={button({ variant: "secondary", size: "sm" })}>
                <HandHeart className="size-4" aria-hidden />
                Aportar a esta necesidad
              </Link>
            ) : null}
          </>
        ) : (
          <Link href={`/emergencias/${emergencia}/convocatorias`} className={`${chip("neutral")} hover:text-tinta`}>
            En convocatoria
          </Link>
        )}
      </span>
    </li>
  );
}

/**
 * La foto del territorio: cada municipio con una barra de cuánto de lo que pidió ya tiene quien lo compre. Primero
 * los que menos tienen. Cada fila lleva a sus pedidos.
 */
function Cobertura({ municipios, total }: { municipios: MunicipioVista[]; total: number }) {
  return (
    <Capitulo
      id="cobertura"
      tone="noche"
      title="Cuánto tiene cubierto cada municipio"
      lead={`De lo que pidió cada alcaldía, cuánto ya tiene quien lo compre. Primero los que menos tienen; ${number(total)} pedidos en total.`}
    >
      <ul className="divide-y divide-white/12 border-y border-white/12">
        {municipios.map((item) => {
          const pct = Math.round(item.coverage * 100);
          return (
            <li key={item.municipio.id}>
              <a
                href={`#m-${item.municipio.id}`}
                className="group grid gap-x-10 gap-y-3 py-6 transition-colors hover:bg-white/[0.03] md:grid-cols-[13rem_minmax(0,1fr)_12rem] md:items-center"
              >
                <span className="min-w-0">
                  <span className="block font-display text-[24px] leading-tight font-semibold tracking-[-0.025em] text-white">{item.municipio.name}</span>
                  <span className="block text-[14px] text-white/55">{number(item.municipio.families)} familias</span>
                </span>
                <Barra
                  grow
                  className="h-10 rounded-[12px]"
                  track="bg-white/8"
                  gap="border-noche"
                  total={100}
                  label={`${item.municipio.name}: ${pct} % cubierto`}
                  segments={[
                    {
                      id: "cubierto",
                      value: pct,
                      className: "bg-white",
                      label: "Cubierto",
                      inside: pct >= 14 ? <span className="num px-4 font-display text-[18px] font-semibold tracking-[-0.02em] text-tinta">{pct}&nbsp;%</span> : undefined,
                    },
                  ]}
                />
                <span className="text-[14.5px] text-white/70 md:text-right">
                  {pct < 14 ? <span className="num mr-2 font-display text-[18px] font-semibold text-white">{pct}&nbsp;%</span> : null}
                  {number(item.cubiertas)} de {number(item.necesidades.length)} {item.necesidades.length === 1 ? "pedido cubierto" : "pedidos cubiertos"}
                  <span className="mt-0.5 block text-[13px] text-white/45 transition-colors group-hover:text-white/75">Ver sus pedidos</span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </Capitulo>
  );
}

function Territorio({ id, rubro }: { id: EmergenciaId; rubro: RubroId | null }) {
  const view = useVista(id);
  const { emergencia } = view;
  const active = emergencia.status === "activa";
  const base = `/emergencias/${emergencia.id}/territorio`;
  const municipios = porMunicipio(view).sort((a, b) => a.coverage - b.coverage);
  const presentes = RUBRO_IDS.filter((item) => view.necesidades.some((necesidad) => necesidad.rubro === item));
  const families = emergencia.municipios.reduce((sum, municipio) => sum + municipio.families, 0);
  const cubiertas = view.calificacion.medidas.find((medida) => medida.id === "cubiertas");
  const visibles = municipios
    .map((item) => ({ ...item, shown: item.necesidades.filter((necesidad) => !rubro || necesidad.rubro === rubro) }))
    .filter((item) => item.shown.length > 0);

  return (
    <div className={HASTA_EL_PIE}>
      <div className={container}>
      <PageIntro
        title="Lo que pidió cada municipio y lo que falta"
        lead={`${number(emergencia.municipios.length)} alcaldías hicieron su evaluación de daños: ${number(view.necesidades.length)} pedidos para las ${number(families)} familias del registro. Aquí ves quién compra cada uno y cuánto no cubre nadie todavía.`}
        aside={
          cubiertas ? (
            <Cifra
              label="De lo pedido ya tiene quien lo compre"
              value={Math.round(cubiertas.score * 100)}
              format={(value) => `${Math.round(value)} %`}
              note="En promedio, pedido por pedido"
            />
          ) : null
        }
      />
      </div>

      <Cobertura municipios={municipios} total={view.necesidades.length} />

      <Capitulo
        id="municipios"
        tone="blanco"
        title="Lo que pidió cada uno"
        lead="Cada pedido con su fuente, quién lo compra y cuánto falta. La barra muestra lo asignado y, rayado, lo que está en convocatoria."
      >
        <nav aria-label="Filtrar por rubro" className="mb-4 flex flex-wrap gap-2">
          <Link href={base} scroll={false} replace aria-current={!rubro ? "page" : undefined} className={pill(!rubro)}>
            Todos los rubros
          </Link>
          {presentes.map((item) => {
            const Icon = RUBRO_ICONS[item];
            return (
              <Link
                key={item}
                href={`${base}?rubro=${item}`}
                scroll={false}
                replace
                aria-current={rubro === item ? "page" : undefined}
                className={pill(rubro === item)}
              >
                <Icon className="size-4" strokeWidth={1.9} aria-hidden />
                {rubroName(item)}
              </Link>
            );
          })}
        </nav>

        {visibles.length === 0 ? (
          <div className="mt-10">
            <Empty title={`Ningún municipio pidió ${rubro ? rubroName(rubro).toLowerCase() : "esto"}`} action={<Link href={base} className={button({ variant: "secondary", size: "sm" })}>Ver todos los rubros</Link>}>
              Elige otro rubro o mira todos los pedidos.
            </Empty>
          </div>
        ) : (
          visibles.map((item) => (
            <div key={item.municipio.id} id={`m-${item.municipio.id}`} className="mt-14 scroll-mt-40 first-of-type:mt-12">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-x-12 gap-y-5">
                <div className="min-w-0">
                  <h3 className="font-display text-[30px] leading-[1.05] font-semibold tracking-[-0.03em] text-tinta">{item.municipio.name}</h3>
                  <p className="mt-1.5 text-[14px] text-niebla">
                    {item.municipio.department}. Fuente: {item.sources.join("; ")}
                  </p>
                </div>
                <dl className="flex flex-wrap gap-x-10 gap-y-4 md:text-right">
                  <Dato label="Familias en el registro">{number(item.municipio.families)}</Dato>
                  <Dato label="Pedidos cubiertos del todo">
                    {number(item.cubiertas)} de {number(item.necesidades.length)}
                  </Dato>
                  <Dato label="De lo pedido, con quien lo compre">{Math.round(item.coverage * 100)}&nbsp;%</Dato>
                </dl>
              </div>
              <ul className="divide-y divide-linea border-y border-linea">
                {item.shown.map((necesidad) => (
                  <Pedido key={necesidad.id} necesidad={necesidad} emergencia={emergencia.id} active={active} />
                ))}
              </ul>
            </div>
          ))
        )}
      </Capitulo>
    </div>
  );
}

function TerritorioConUrl({ id }: { id: EmergenciaId }) {
  const value = useSearchParams().get("rubro");
  return <Territorio id={id} rubro={isRubro(value) ? value : null} />;
}

/** Las necesidades de una emergencia, municipio por municipio, con filtro por rubro en la URL (`?rubro=`). */
export function TerritorioPublico({ id }: { id: EmergenciaId }) {
  return (
    <Suspense fallback={<Territorio id={id} rubro={null} />}>
      <TerritorioConUrl id={id} />
    </Suspense>
  );
}
