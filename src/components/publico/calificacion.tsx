"use client";

import { useInView, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRef } from "react";

import { PageIntro } from "@/components/base/seccion";
import { CountUp } from "@/components/motion/reveal";
import { RUBRO_ICONS } from "@/components/rubro-icon";
import { EMERGENCIAS, type EmergenciaId } from "@/lib/datos";
import { useVista } from "@/lib/flujos";
import { dateLong, money, number, rubroName, when, type RubroId } from "@/lib/llaves";
import { container, rows } from "@/lib/ui";

import { cambiosDeReparto } from "./derivar";
import { Barra, Capitulo, HASTA_EL_PIE } from "./partes";

/** "Inundaciones del Atrato" se lee "el Atrato"; "Inundaciones en La Mojana", "La Mojana". Sin cambiar mayúsculas. */
const shortName = (name: string) => name.replace(/^Inundaciones del /, "el ").replace(/^Inundaciones en /, "");

const decimal = (value: number) => value.toLocaleString("es-CO", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** "+4 puntos", "−3 puntos" o "igual". */
function delta(value: number): string {
  if (value === 0) return "Igual";
  return `${value > 0 ? "+" : "−"}${Math.abs(value)} ${Math.abs(value) === 1 ? "punto" : "puntos"}`;
}

const link = "font-medium text-tinta underline decoration-humo underline-offset-4 hover:decoration-tinta";

/** Tonos de un mismo gris para los rubros: el rubro no es un estado, así que no lleva color. */
const SHADE: Record<RubroId, string> = {
  alimentacion: "bg-tinta text-white",
  agua: "bg-[#3b4744] text-white",
  albergue: "bg-[#66716e] text-white",
  salud: "bg-[#a3aba8] text-tinta",
  aseo: "bg-[#cfd4d1] text-tinta",
};
const ORDER: RubroId[] = ["alimentacion", "agua", "albergue", "salud", "aseo"];

/**
 * Un reparto entre los cinco rubros en una sola barra. Con `from`, la barra arranca en ese reparto y se mueve al
 * suyo cuando entra en pantalla: así se ve cómo cambió de una emergencia a la otra.
 */
function RepartoBarra({ label, values, from }: { label: string; values: Record<RubroId, number>; from?: Record<RubroId, number> }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: "0px 0px -20% 0px" });
  const reduce = useReducedMotion();
  const moved = seen || reduce || !from;
  return (
    <div ref={ref}>
      <p className="text-[15px] font-medium text-tinta">{label}</p>
      <div
        className="mt-3 flex h-16 overflow-hidden rounded-[18px]"
        role="img"
        aria-label={`${label}: ${ORDER.map((rubro) => `${rubroName(rubro)} ${values[rubro]} %`).join(", ")}`}
      >
        {ORDER.filter((rubro) => values[rubro] > 0 || (from?.[rubro] ?? 0) > 0).map((rubro) => {
          const width = moved ? values[rubro] : (from?.[rubro] ?? values[rubro]);
          return (
            <div
              key={rubro}
              className={`flex min-w-0 items-center overflow-hidden border-piedra transition-[width] delay-300 duration-[1300ms] ease-[var(--ease-salida)] last:border-r-0 ${width > 0 ? "border-r-2" : ""} ${SHADE[rubro]}`}
              style={{ width: `${width}%` }}
            >
              <span className="truncate px-3.5 text-[13.5px] font-semibold whitespace-nowrap">
                {values[rubro] >= 14 ? `${rubroName(rubro)} ${values[rubro]} %` : `${values[rubro]} %`}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function LeyendaRubros() {
  return (
    <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[13.5px] text-niebla">
      {ORDER.map((rubro) => (
        <li key={rubro} className="flex items-center gap-2">
          <span className={`size-3 rounded-[4px] ${SHADE[rubro].split(" ")[0]}`} aria-hidden />
          {rubroName(rubro)}
        </li>
      ))}
    </ul>
  );
}

/** La calificación de una emergencia: la nota, sus cinco medidas, los proveedores y el reparto que deja. */
export function CalificacionPublica({ id }: { id: EmergenciaId }) {
  const view = useVista(id);
  const { emergencia, calificacion } = view;
  const active = emergencia.status === "activa";
  const suggested = emergencia.suggestedFrom ? EMERGENCIAS.find((item) => item.id === emergencia.suggestedFrom) : undefined;
  // La emergencia de la que arrancó (o esta misma, si no arrancó de otra): el hook se llama siempre.
  const origen = useVista(emergencia.suggestedFrom ?? id);
  const herederas = EMERGENCIAS.filter((item) => item.suggestedFrom === emergencia.id);
  const proxima = emergencia.kind === "Sismo" ? "el próximo sismo parecido" : "la próxima inundación parecida";
  const cambios = suggested ? cambiosDeReparto(view) : [];

  const heredera = herederas[0];
  const vistaHeredera = useVista(heredera?.id ?? id);

  return (
    <div className={HASTA_EL_PIE}>
      <div className={container}>
        <PageIntro
          title={active ? "Cómo va esta emergencia" : "Cómo le fue a esta emergencia"}
          lead={
            active
              ? `Es una nota provisional: va en ${decimal(calificacion.nota)} de 5 en el día ${number(view.day)} y cambia con cada pago. Sale de cinco medidas que se calculan solas, de los mismos pagos.`
              : `Se cerró el ${emergencia.end ? dateLong(emergencia.end) : "día de su cierre"}, después de ${number(view.day)} días. Su nota sale de cinco medidas que se calculan solas, de los mismos pagos.`
          }
        />
      </div>

      {/* La nota, gigante, y las cinco medidas que la forman */}
      <section id="medidas" aria-labelledby="medidas-titulo" className="scroll-mt-36 bg-noche text-white">
        <div className={`${container} grid gap-14 py-20 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20 lg:py-28`}>
          <div className="lg:sticky lg:top-40 lg:h-fit">
            <p className="text-[15px] font-medium text-white/65">{active ? `Va en, al día ${number(view.day)}` : "Nota final"}</p>
            <p className="num mt-3 font-display text-[clamp(8rem,15vw,13.5rem)] leading-[0.8] font-semibold tracking-[-0.06em]">
              <CountUp value={calificacion.nota} format={decimal} duration={1.8} />
            </p>
            <p className="mt-10 text-[18px] text-white/75">de 5{active ? ", y cambia con cada pago" : `, del ${dateLong(emergencia.start)} al ${emergencia.end ? dateLong(emergencia.end) : "cierre"}`}</p>
          </div>
          <div>
            <h2 id="medidas-titulo" className="font-display text-[clamp(1.8rem,2.7vw,2.5rem)] leading-[1.04] font-semibold tracking-[-0.032em]">
              De dónde sale la nota
            </h2>
            <p className="mt-3 text-[clamp(1.05rem,1.35vw,1.25rem)] leading-[1.55] text-white/65">
              Cada medida vale de 0 a 1 punto y la nota es la suma. Nadie la pone a mano.
            </p>
            <ul className="mt-10 divide-y divide-white/12 border-y border-white/12">
              {calificacion.medidas.map((medida) => (
                <li key={medida.id} className="grid gap-x-8 gap-y-3 py-6 sm:grid-cols-[minmax(0,1fr)_7.5rem] sm:items-end">
                  <span className="min-w-0">
                    <span className="block text-[17px] font-semibold text-white">{medida.label}</span>
                    <span className="mt-0.5 block text-[14.5px] leading-snug text-white/55">{medida.detail}</span>
                    <span className="mt-4 flex items-center gap-4">
                      <Barra
                        grow
                        className="h-2 rounded-full"
                        track="bg-white/10"
                        gap="border-noche"
                        total={1}
                        label={`${medida.label}: ${decimal(medida.score)} de 1`}
                        segments={[{ id: "score", value: medida.score, className: "bg-white", label: medida.label }]}
                      />
                      <span className="num shrink-0 text-[13.5px] text-white/55">{decimal(medida.score)} de 1</span>
                    </span>
                  </span>
                  <span className="num font-display text-[30px] leading-none font-semibold tracking-[-0.03em] sm:text-right">{medida.value}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <Capitulo
        id="proveedores"
        tone="blanco"
        title="Cómo le fue a cada proveedor"
        lead="Cuántas entregas tuvo, cuántas se giraron y en cuántas una regla frenó algo. Queda a la vista para la próxima emergencia."
      >
        <div className="hidden grid-cols-[minmax(0,1fr)_7rem_7rem_7rem_8.5rem] gap-x-8 pb-3 text-[13px] font-medium text-niebla md:grid">
          <span>Proveedor</span>
          <span className="text-right">Entregas</span>
          <span className="text-right">Giradas</span>
          <span className="text-right">Frenadas</span>
          <span className="text-right">Girado</span>
        </div>
        <ul className={rows}>
          {calificacion.proveedores.map((item) => (
            <li key={item.provider.nit} className="grid grid-cols-3 gap-x-6 gap-y-3 py-5 md:grid-cols-[minmax(0,1fr)_7rem_7rem_7rem_8.5rem] md:items-center md:gap-x-8">
              <span className="col-span-3 min-w-0 md:col-span-1">
                <span className="block text-[16px] font-semibold text-tinta">{item.provider.name}</span>
                <span className="num block text-[13.5px] text-niebla">NIT {item.provider.nit}</span>
              </span>
              <span className="num text-[15.5px] text-tinta md:text-right">
                <span className="text-[12.5px] text-niebla md:hidden">Entregas </span>
                {number(item.entregas)}
              </span>
              <span className="num text-[15.5px] text-tinta md:text-right">
                <span className="text-[12.5px] text-niebla md:hidden">Giradas </span>
                {number(item.pagadas)}
              </span>
              <span className={`num text-[15.5px] md:text-right ${item.frenadas > 0 ? "font-semibold text-alerta" : "text-tinta"}`}>
                <span className="text-[12.5px] font-normal text-niebla md:hidden">Frenadas </span>
                {number(item.frenadas)}
              </span>
              <span className="num col-span-3 font-display text-[19px] font-semibold tracking-[-0.02em] text-tinta md:col-span-1 md:text-right">
                {money(item.amount)}
              </span>
            </li>
          ))}
        </ul>
      </Capitulo>

      {/* El reparto que deja: pasa a la siguiente emergencia parecida */}
      <Capitulo
        id="reparto"
        tone="piedra"
        title="El punto de partida para la próxima emergencia parecida"
        lead={
          active
            ? `Así se ha repartido hasta hoy lo asignado entre los rubros. Si cerrara hoy, ${proxima} arrancaría con estos porcentajes.`
            : `Así se repartió lo asignado entre los rubros. Con estos porcentajes arranca ${proxima}.`
        }
      >
        <div className="space-y-8">
          <RepartoBarra label={active ? "Lo asignado hasta hoy, de cada 100 pesos" : "Lo que deja, de cada 100 pesos asignados"} values={calificacion.reparto} />
          {heredera ? (
            <RepartoBarra label={`Con lo que arrancó y va ${shortName(heredera.name)}`} values={vistaHeredera.pcts} from={calificacion.reparto} />
          ) : null}
          <LeyendaRubros />
        </div>
        <div className="mt-12 hidden grid-cols-[13rem_minmax(0,1fr)_7rem_7rem] gap-x-8 pb-3 text-[13px] font-medium text-niebla md:grid">
          <span>Rubro</span>
          <span>Lo que se le asignó frente a su plan</span>
          <span className="text-right">Reparto</span>
          <span className="text-right">Su plan</span>
        </div>
        <ul className="divide-y divide-humo/30 border-y border-humo/30 max-md:mt-10">
          {ORDER.map((rubro) => {
            const Icon = RUBRO_ICONS[rubro];
            return (
              <li key={rubro} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-5 gap-y-3 py-4 md:grid-cols-[13rem_minmax(0,1fr)_7rem_7rem] md:gap-x-8">
                <span className="flex items-center gap-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-white text-tinta" aria-hidden>
                    <Icon className="size-5" strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-semibold text-tinta">{rubroName(rubro)}</span>
                </span>
                <span className="hidden text-[14.5px] text-niebla md:block">
                  {calificacion.reparto[rubro] === view.pcts[rubro]
                    ? "Lo mismo que su plan"
                    : calificacion.reparto[rubro] > view.pcts[rubro]
                      ? `${delta(calificacion.reparto[rubro] - view.pcts[rubro]).replace("+", "")} más que su plan`
                      : `${delta(calificacion.reparto[rubro] - view.pcts[rubro]).replace("−", "")} menos que su plan`}
                </span>
                <span className="num text-right font-display text-[24px] leading-none font-semibold tracking-[-0.03em] text-tinta">
                  {calificacion.reparto[rubro]} %
                </span>
                <span className="num hidden text-right text-[15.5px] text-niebla md:block">{view.pcts[rubro]}&nbsp;%</span>
              </li>
            );
          })}
        </ul>
        {heredera ? (
          <p className="mt-8 text-[15px] leading-relaxed text-niebla">
            {heredera.name} arrancó con este reparto y coordinación lo ajustó a su territorio.{" "}
            <Link href={`/emergencias/${heredera.id}/calificacion#arranque`} className={link}>
              Ver la diferencia rubro por rubro
            </Link>
          </p>
        ) : null}
      </Capitulo>

      {suggested ? (
        <Capitulo
          id="arranque"
          tone="blanco"
          title="Arrancó con el reparto de una emergencia parecida"
          lead={`Al abrirse tomó el reparto con que cerró ${suggested.name}. Coordinación lo ajustó a lo que pidió este territorio; la diferencia queda a la vista.`}
        >
          <div className="space-y-8">
            <RepartoBarra label={`Lo que dejó ${shortName(suggested.name)}, sugerido al abrir`} values={origen.calificacion.reparto} />
            <RepartoBarra label={`El plan de ${shortName(emergencia.name)} hoy`} values={view.pcts} from={origen.calificacion.reparto} />
          </div>
          <div className="mt-12 hidden grid-cols-[13rem_minmax(0,1fr)_8rem_8rem_8rem] gap-x-8 pb-3 text-[13px] font-medium text-niebla md:grid">
            <span>Rubro</span>
            <span />
            <span className="text-right">Sugerido</span>
            <span className="text-right">Hoy</span>
            <span className="text-right">Diferencia</span>
          </div>
          <ul className={`${rows} max-md:mt-10`}>
            {ORDER.map((rubro) => {
              const Icon = RUBRO_ICONS[rubro];
              const before = origen.calificacion.reparto[rubro];
              const now = view.pcts[rubro];
              return (
                <li key={rubro} className="grid grid-cols-3 items-center gap-x-6 gap-y-3 py-4 md:grid-cols-[13rem_minmax(0,1fr)_8rem_8rem_8rem] md:gap-x-8">
                  <span className="col-span-3 flex items-center gap-4 md:col-span-2">
                    <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-piedra text-tinta" aria-hidden>
                      <Icon className="size-5" strokeWidth={1.8} />
                    </span>
                    <span className="text-[16px] font-semibold text-tinta">{rubroName(rubro)}</span>
                  </span>
                  <span className="num text-[15.5px] text-niebla md:text-right">
                    <span className="text-[12.5px] md:hidden">Sugerido </span>
                    {before} %
                  </span>
                  <span className="num text-[15.5px] font-semibold text-tinta md:text-right">
                    <span className="text-[12.5px] font-normal text-niebla md:hidden">Hoy </span>
                    {now} %
                  </span>
                  <span className={`num text-[15.5px] md:text-right ${now === before ? "text-niebla" : "font-semibold text-tinta"}`}>{delta(now - before)}</span>
                </li>
              );
            })}
          </ul>
          {cambios.length ? (
            <div className="mt-10 max-w-[48rem]">
              <p className="text-[15px] font-semibold text-tinta">Lo que dice la bitácora</p>
              <ul className="mt-3 space-y-4">
                {cambios.map((entry) => (
                  <li key={entry.at} className="border-l-2 border-linea pl-4">
                    <p className="text-[15.5px] leading-relaxed text-tinta">{entry.what}</p>
                    <p className="mt-0.5 text-[13.5px] text-niebla">
                      {entry.who}, {when(entry.at)}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="mt-8 text-[15px] text-niebla">
            <Link href={`/emergencias/${suggested.id}/calificacion`} className={link}>
              Ver la calificación de {suggested.name}
            </Link>
          </p>
        </Capitulo>
      ) : null}
    </div>
  );
}
