"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

import { Cifra } from "@/components/base/cifra";
import { PageIntro } from "@/components/base/seccion";
import { CountUp } from "@/components/motion/reveal";
import { RUBRO_ICONS } from "@/components/rubro-icon";
import { EMERGENCIAS, type EmergenciaId } from "@/lib/datos";
import { useVista } from "@/lib/flujos";
import { dateLong, money, moneyLong, number, percent , sobreTope } from "@/lib/llaves";
import { container, pill } from "@/lib/ui";

import { aportesPorActor, confiadoA, simularTopes } from "./derivar";
import { Barra, Capitulo, HASTA_EL_PIE, Leyenda } from "./partes";

/** Tonos de blanco sobre la franja oscura: distinguen a cada actor sin usar colores que digan un estado. */
const SHADES = ["bg-white", "bg-white/75", "bg-white/55", "bg-white/38", "bg-white/24", "bg-white/14", "bg-white/8"];
const INK = ["text-tinta", "text-tinta", "text-tinta", "text-white", "text-white", "text-white", "text-white"];
const shade = (index: number) => SHADES[Math.min(index, SHADES.length - 1)];
const ink = (index: number) => INK[Math.min(index, INK.length - 1)];

const GIRADO = "bg-bosque-700";
const SIN_GIRAR = "bg-tinta/30";

/** Lo que podría entrar a la caja en el ensayo del cupo dinámico, en millones. */
const ENSAYOS = [0, 500, 1000, 3000];

/** Una cifra de una columna: en pantallas chicas lleva su etiqueta encima. */
function Col({ label, children, strong = false }: { label: string; children: ReactNode; strong?: boolean }) {
  return (
    <span className="min-w-0 lg:text-right">
      <span className="block text-[12.5px] text-niebla lg:hidden">{label}</span>
      <span className={`num block ${strong ? "font-display text-[20px] font-semibold tracking-[-0.02em] text-tinta" : "text-[15.5px] text-tinta"}`}>
        {children}
      </span>
    </span>
  );
}

/** La caja de una emergencia: quién puso la plata, quién la ejecuta y cuánto le queda a cada rubro. */
export function PlataPublica({ id }: { id: EmergenciaId }) {
  const view = useVista(id);
  const { emergencia, totales } = view;
  const [extra, setExtra] = useState(0);
  const grupos = aportesPorActor(view);
  const libre = Math.max(totales.comprometido - totales.asignado, 0);
  const ejecutores = view.actores.filter((item) => item.manages > 0);
  const confiados = grupos.filter((grupo) => grupo.via);
  const ensayo = simularTopes(view, extra);
  const bloqueados = view.rubros.filter((rubro) => ensayo[rubro.id].blocked);
  const destrabados = view.rubros.filter((rubro) => rubro.blocked && !ensayo[rubro.id].blocked);
  const suggested = emergencia.suggestedFrom ? EMERGENCIAS.find((item) => item.id === emergencia.suggestedFrom) : undefined;

  return (
    <div className={HASTA_EL_PIE}>
      <div className={container}>
        <PageIntro
          title="De dónde sale la plata y cuánto queda"
          lead={`${grupos.length === 1 ? "Un actor comprometió" : `${number(grupos.length)} actores comprometieron`} ${moneyLong(totales.comprometido)}. Cada aporte tiene un documento que lo respalda y cada rubro un tope que nadie puede pasar.`}
          aside={
            <div className="flex flex-wrap gap-x-14 gap-y-8">
              <Cifra label="Comprometido" value={totales.comprometido} />
              <Cifra label="Sin asignar todavía" value={libre} note={`${percent(libre, totales.comprometido)} % de la caja`} />
            </div>
          }
        />
      </div>

      {/* La caja, actor por actor */}
      <Capitulo
        id="aportes"
        tone="noche"
        title="Quién puso la plata"
        lead={
          confiados.length
            ? `Cada aporte con el documento que lo respalda. ${confiados[0].name} cuentan aquí, aunque las ejecuta otro actor: ${confiados[0].via}.`
            : "Cada aporte con el documento que lo respalda y la fecha en que se comprometió."
        }
      >
        <Barra
          grow
          className="h-28 rounded-[24px]"
          rotulo="largo"
          track="bg-white/5"
          gap="border-noche"
          total={totales.comprometido}
          label={grupos.map((grupo) => `${grupo.name}: ${money(grupo.amount)}`).join(", ")}
          segments={grupos.map((grupo, index) => ({
            id: grupo.id,
            value: grupo.amount,
            className: shade(index),
            label: grupo.name,
            inside:
              grupo.amount / totales.comprometido >= 0.12 ? (
                <span className={`min-w-0 px-5 leading-tight ${ink(index)}`}>
                  <span className="block truncate text-[14px] font-medium opacity-75">{grupo.name}</span>
                  <span className="num block font-display text-[24px] font-semibold tracking-[-0.03em]">{money(grupo.amount)}</span>
                </span>
              ) : undefined,
          }))}
        />
        <ul className="mt-12 divide-y divide-white/12 border-y border-white/12">
          {grupos.map((grupo, index) => (
            <li key={grupo.id} className="grid gap-x-10 gap-y-3 py-6 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_11rem] md:items-center">
              <span className="flex min-w-0 items-start gap-3.5">
                <span className={`mt-1.5 size-3.5 shrink-0 rounded-full ring-1 ring-white/30 ring-inset ${shade(index)}`} aria-hidden />
                <span className="min-w-0">
                  <span className="block text-[17px] font-semibold text-white">{grupo.name}</span>
                  {grupo.kind ? <span className="block text-[14px] text-white/55">{grupo.kind}</span> : null}
                </span>
              </span>
              <span className="min-w-0 space-y-2 pl-8 md:pl-0">
                {grupo.aportes.map((aporte) => (
                  <span key={aporte.id} className="block">
                    <span className="block text-[15.5px] text-white/90">{aporte.backing}</span>
                    <span className="block text-[14px] text-white/55">
                      {aporte.amount < 0
                        ? `El ${dateLong(aporte.date)} salieron ${money(-aporte.amount)} de la caja`
                        : `Desde el ${dateLong(aporte.date)}${grupo.aportes.length > 1 ? `, ${money(aporte.amount)}` : ""}${aporte.note ? `. ${aporte.note}` : ""}`}
                    </span>
                  </span>
                ))}
              </span>
              <span className="pl-8 md:pl-0 md:text-right">
                <span className="num block font-display text-[26px] leading-none font-semibold tracking-[-0.03em] text-white">{money(grupo.amount)}</span>
                <span className="mt-1.5 block text-[14px] text-white/55">
                  {grupo.amount / totales.comprometido < 0.01 ? "Menos de 1 %" : `${percent(grupo.amount, totales.comprometido)} %`} del total
                </span>
              </span>
            </li>
          ))}
        </ul>
      </Capitulo>

      {/* Quién la ejecuta */}
      <Capitulo
        id="ejecutan"
        tone="blanco"
        title="Quién la ejecuta y cuánto le queda"
        lead="Cada actor compra con lo que maneja: su aporte más lo que otros le confiaron. Su saldo es lo que todavía puede asignar."
        action={
          <Leyenda
            items={[
              { label: "Girado", className: GIRADO },
              { label: "Asignado, sin girar", className: SIN_GIRAR },
              { label: "Saldo", className: "bg-piedra" },
            ]}
          />
        }
      >
        <div className="hidden grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_7.5rem_7.5rem_8.5rem] gap-x-8 pb-3 text-[13px] font-medium text-niebla lg:grid">
          <span>Quién ejecuta</span>
          <span>Lo que maneja</span>
          <span className="text-right">Asignó</span>
          <span className="text-right">Giró</span>
          <span className="text-right">Saldo</span>
        </div>
        <ul className="divide-y divide-linea border-y border-linea">
          {ejecutores.map((item) => {
            const confiado = confiadoA(view, item.actor.id);
            return (
              <li key={item.actor.id} className="grid grid-cols-3 gap-x-6 gap-y-4 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_7.5rem_7.5rem_8.5rem] lg:items-center lg:gap-x-8">
                <span className="col-span-3 min-w-0 lg:col-span-1">
                  <span className="block text-[17px] font-semibold text-tinta">{item.actor.name}</span>
                  <span className="block text-[14px] text-niebla">
                    Maneja {money(item.manages)}
                    {confiado > 0 ? `, con ${money(confiado)} que le confiaron` : ""}
                  </span>
                </span>
                <span className="col-span-3 lg:col-span-1">
                  <Barra
                    grow
                    gap="border-white"
                    total={item.manages}
                    label={`Girado ${money(item.paid)}, asignado sin girar ${money(item.assigned - item.paid)}, saldo ${money(item.balance)}`}
                    segments={[
                      { id: "girado", value: item.paid, className: GIRADO, label: "Girado" },
                      { id: "asignado", value: item.assigned - item.paid, className: SIN_GIRAR, label: "Asignado, sin girar" },
                    ]}
                  />
                  <span className="mt-2 block text-[13.5px] text-niebla">{percent(item.assigned, item.manages)} % asignado</span>
                </span>
                <Col label="Asignó">{money(item.assigned)}</Col>
                <Col label="Giró">{money(item.paid)}</Col>
                <Col label="Saldo" strong>
                  {money(item.balance)}
                </Col>
              </li>
            );
          })}
        </ul>
        {confiados.map((grupo) => (
          <p key={grupo.id} className="mt-6 max-w-[44rem] text-[15px] leading-relaxed text-niebla">
            La plata de {grupo.name.charAt(0).toLowerCase()}
            {grupo.name.slice(1)} ({money(grupo.amount)}) la ejecuta otro actor: {grupo.via}. Por eso cuenta en el saldo de ese actor y no tiene fila propia.
          </p>
        ))}
      </Capitulo>

      {/* Topes por rubro, con el ensayo del cupo dinámico */}
      <Capitulo
        id="topes"
        tone="piedra"
        title="Un tope para cada rubro"
        lead="Cada rubro recibe su porcentaje del total. Si entra más plata, el tope sube solo; nunca baja de lo que ya se asignó."
        action={
          <Leyenda
            items={[
              { label: "Girado", className: GIRADO },
              { label: "Asignado, sin girar", className: SIN_GIRAR },
              { label: "Libre", className: "bg-white" },
            ]}
          />
        }
      >
        <div className="mb-10 flex flex-wrap items-center gap-x-5 gap-y-3">
          <p className="text-[15px] font-semibold text-tinta">¿Y si entra más plata?</p>
          <div role="group" aria-label="Ensayar con más plata en la caja" className="flex flex-wrap gap-2">
            {ENSAYOS.map((value) => (
              <button key={value} type="button" aria-pressed={extra === value} onClick={() => setExtra(value)} className={pill(extra === value)}>
                {value === 0 ? "Con la caja de hoy" : money(value).replace("$", "+$")}
              </button>
            ))}
          </div>
          <p className="text-[14.5px] text-niebla" aria-live="polite">
            {extra === 0
              ? `Caja de ${money(totales.comprometido)}.`
              : `Con ${money(extra)} más, la caja sería de ${money(totales.comprometido + extra)}.${
                  destrabados.length ? ` ${destrabados.map((rubro) => rubro.name).join(" y ")} volvería a tener cupo.` : ""
                }`}
          </p>
        </div>

        <div className="hidden grid-cols-[13rem_minmax(0,1fr)_5.5rem_7rem_7rem_7rem] gap-x-8 pb-3 text-[13px] font-medium text-niebla lg:grid">
          <span>Rubro</span>
          <span>Lo asignado dentro del tope</span>
          <span className="text-right">Del plan</span>
          <span className="text-right">Tope</span>
          <span className="text-right">Asignado</span>
          <span className="text-right">Libre</span>
        </div>
        <ul className="divide-y divide-humo/30 border-y border-humo/30">
          {view.rubros.map((rubro) => {
            const Icon = RUBRO_ICONS[rubro.id];
            const now = ensayo[rubro.id];
            const over = sobreTope(totales.comprometido + extra, view.pcts, rubro);
            return (
              <li key={rubro.id} className="grid grid-cols-4 gap-x-6 gap-y-4 py-6 lg:grid-cols-[13rem_minmax(0,1fr)_5.5rem_7rem_7rem_7rem] lg:items-center lg:gap-x-8">
                <span className="col-span-4 flex items-center gap-4 lg:col-span-1">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white text-tinta" aria-hidden>
                    <Icon className="size-5" strokeWidth={1.8} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[16.5px] font-semibold text-tinta">{rubro.name}</span>
                    {over > 0 ? (
                      <span className="block text-[13.5px] font-medium text-alerta">{money(over)} por encima de su tope</span>
                    ) : now.blocked ? (
                      <span className="block text-[13.5px] text-niebla">No admite más asignaciones</span>
                    ) : null}
                  </span>
                </span>
                <span className="col-span-4 lg:col-span-1">
                  <Barra
                    grow
                    className="h-4 rounded-full"
                    track="bg-white"
                    gap="border-piedra"
                    total={now.tope}
                    label={`${rubro.name}: girado ${money(rubro.paid)}, asignado sin girar ${money(rubro.assigned - rubro.paid)}, libre ${money(now.free)}`}
                    segments={[
                      { id: "girado", value: rubro.paid, className: GIRADO, label: "Girado" },
                      { id: "asignado", value: rubro.assigned - rubro.paid, className: SIN_GIRAR, label: "Asignado, sin girar" },
                    ]}
                  />
                  <span className="mt-2 block text-[13.5px] text-niebla">
                    {percent(rubro.assigned, now.tope)} % del tope asignado, {money(rubro.paid)} ya girados
                  </span>
                </span>
                <Col label="Del plan">{rubro.pct}&nbsp;%</Col>
                <Col label="Tope">
                  <CountUp value={now.tope} format={money} />
                </Col>
                <Col label="Asignado">{money(rubro.assigned)}</Col>
                <Col label="Libre" strong>
                  {now.blocked ? <span className="text-alerta">Sin cupo</span> : <CountUp value={now.free} format={money} />}
                </Col>
              </li>
            );
          })}
        </ul>
        <div className="mt-8 max-w-[46rem] space-y-3 text-[15px] leading-relaxed text-niebla">
          {bloqueados.map((rubro) =>
            sobreTope(totales.comprometido + extra, view.pcts, rubro) > 0 ? (
              <p key={rubro.id}>
                {rubro.name} tiene asignado más de lo que hoy le toca por su porcentaje, porque salió plata de la caja o le quitaron puntos después de asignar.
                Lo asignado no se deshace: su tope se fija ahí, no admite más compras y los demás rubros ceden esa diferencia.
              </p>
            ) : (
              <p key={rubro.id}>
                {rubro.name} ya asignó todo su tope. Para comprar más, coordinación tiene que subirle el porcentaje o tiene que entrar más plata a la caja.
              </p>
            ),
          )}
          {totales.deficit > 0 && extra === 0 ? (
            <p className="font-medium text-alerta">
              La caja tiene {money(totales.deficit)} menos de lo que ya está asignado. Ningún rubro admite compras hasta que entre plata o se rechace un pago.
            </p>
          ) : null}
          {extra > 0 ? <p>Es un ensayo: no cambia la caja de verdad. Los topes reales cambian cuando alguien compromete un aporte.</p> : null}
          {suggested ? (
            <p>
              Los porcentajes arrancaron con el reparto que dejó una emergencia parecida: {suggested.name}.{" "}
              <Link
                href={`/emergencias/${emergencia.id}/calificacion#arranque`}
                className="font-medium text-tinta underline decoration-humo underline-offset-4 hover:decoration-tinta"
              >
                Ver la comparación
              </Link>
            </p>
          ) : null}
        </div>
      </Capitulo>
    </div>
  );
}
