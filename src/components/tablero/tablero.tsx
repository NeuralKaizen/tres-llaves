"use client";

import { Check, Lock, Minus, Plus, X } from "lucide-react";
import { useState } from "react";

import { PageHeader } from "@/components/page";
import { RUBRO_ICONS } from "@/components/rubro-icon";
import { ACTORS, isBlocked, money, round10, topes, when, type Rubro, type RubroId } from "@/lib/llaves";
import { addBudget, logOf, pctsOf, rubrosOf, setPcts, totalOf, useDemo } from "@/lib/store";
import { button, card, chip, darkCard, dot, eyebrow, fieldBox, iconTile, pill, sectionTitle } from "@/lib/ui";

const STEPS = [2000, 4000, -4000, -8000];

function list(names: string[]) {
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} y ${names.at(-1)}` : names[0];
}

export function Tablero() {
  const demo = useDemo();
  const rubros = rubrosOf(demo);
  const pcts = pctsOf(demo);
  const total = totalOf(demo);
  const assigned = rubros.reduce((sum, rubro) => sum + rubro.assigned, 0);
  const invoiced = Math.round(rubros.reduce((sum, rubro) => sum + rubro.invoiced, 0) * 10) / 10;
  const paid = Math.round(rubros.reduce((sum, rubro) => sum + rubro.paid, 0) * 10) / 10;

  const [amount, setAmount] = useState(0);
  const [actor, setActor] = useState(ACTORS[2].id);
  const [draft, setDraft] = useState<Record<RubroId, number> | null>(null);

  const preview = total + amount;
  const tooLow = preview < assigned;
  const now = topes(total, pcts, rubros);
  const next = topes(tooLow ? total : preview, draft ?? pcts, rubros);
  const pending = amount !== 0 || draft !== null;
  const shown = pending ? next : now;
  const free = (pending ? preview : total) - assigned;

  const actorName = ACTORS.find((item) => item.id === actor)?.name ?? "Coordinación";
  const blockedNow = rubros.filter((rubro) => isBlocked(now[rubro.id], rubro));
  const blockedNext = rubros.filter((rubro) => isBlocked(next[rubro.id], rubro));
  const newlyBlocked = blockedNext.filter((rubro) => !blockedNow.includes(rubro)).map((rubro) => rubro.name);
  const unblocked = blockedNow.filter((rubro) => !blockedNext.some((item) => item.id === rubro.id)).map((rubro) => rubro.name);

  function sentence() {
    if (tooLow) return `No se puede: quedarían ${money(preview)} y ya hay ${money(assigned)} asignados.`;
    const parts: string[] = [];
    if (unblocked.length) parts.push(`${list(unblocked)} se ${unblocked.length > 1 ? "desbloquean" : "desbloquea"}.`);
    if (newlyBlocked.length)
      parts.push(
        `${list(newlyBlocked)} se ${newlyBlocked.length > 1 ? "bloquean" : "bloquea"}: ya ${newlyBlocked.length > 1 ? "tenían" : "tenía"} asignado más que su nuevo tope.`,
      );
    parts.push(`Quedarían ${money(round10(preview - assigned))} libres para nuevas asignaciones.`);
    return parts.join(" ");
  }

  function register() {
    if (amount === 0 || tooLow) return;
    const changes = [
      amount > 0 ? `Comprometió ${money(amount)} más` : `Retiró ${money(-amount)}`,
      `el total quedó en ${money(preview)}`,
    ];
    if (unblocked.length) changes.push(`${list(unblocked)} se desbloqueó`);
    if (newlyBlocked.length) changes.push(`${list(newlyBlocked)} se bloqueó`);
    addBudget({ actor: actorName, amount }, changes.join("; "));
    setAmount(0);
  }

  const draftPcts = draft ?? pcts;
  const draftSum = Object.values(draftPcts).reduce((sum, value) => sum + value, 0);

  function savePcts() {
    if (!draft || draftSum !== 100) return;
    const moved = rubros
      .filter((rubro) => draft[rubro.id] !== pcts[rubro.id])
      .map((rubro) => `${rubro.name} de ${pcts[rubro.id]} % a ${draft[rubro.id]} %`);
    setPcts(draft, `Cambió los porcentajes: ${list(moved)}`);
    setDraft(null);
  }

  return (
    <>
      <PageHeader
        kicker="Tablero de la emergencia"
        title="Cuánto hay, cuánto se asignó y cuánto se giró"
        aside={
          <ul className="space-y-1.5 text-[14px] text-niebla">
            <Legend color="bg-bosque-800" label="Girado" detail="con sus tres llaves" />
            <Legend color="bg-maiz-400" label="Facturado" detail="espera llaves" />
            <Legend color="bg-bosque-200" label="Asignado" detail="sin factura aún" />
            <Legend color="bg-linea" label="Libre" detail="para nuevas asignaciones" />
          </ul>
        }
      >
        Todos los actores gastan contra los mismos topes. Cada rubro es un porcentaje del total comprometido: cuando
        entra o sale plata los topes se recalculan, y el rubro que se llena se bloquea.
      </PageHeader>

      <section aria-label="Resumen" className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-[1.3fr_1fr_1fr_1fr_1fr]">
        <div className={`${darkCard} col-span-2 p-6 lg:col-span-1`}>
          <p className="text-[14px] text-white/70">Total comprometido</p>
          <p className="num mt-2 font-display text-[2.6rem] leading-none font-semibold tracking-[-0.04em] text-maiz-400">
            {money(total)}
          </p>
          <p className="mt-3 text-[14px] text-white/70">por {ACTORS.length} actores, cada uno con su respaldo</p>
        </div>
        <Stat label="Asignado" value={money(round10(assigned))} detail={`${Math.round((assigned / total) * 100)} % del total`} />
        <Stat label="Facturado" value={money(invoiced)} detail={`${Math.round((invoiced / assigned) * 100)} % de lo asignado`} />
        <Stat label="Girado" value={money(paid)} detail="cada peso con sus tres llaves" />
        <Stat label="Libre" value={money(round10(total - assigned))} detail="para nuevas asignaciones" />
      </section>

      <section aria-labelledby="cupo" className="mt-14">
        <p className={eyebrow}>Cupo dinámico</p>
        <h2 id="cupo" className={`${sectionTitle} mt-2`}>
          Mueve el presupuesto y mira cómo se reacomodan los topes
        </h2>
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <div className={`${card} p-6 md:p-7`}>
            <h3 className="font-display text-[20px] font-semibold tracking-[-0.02em]">Entra o sale presupuesto</h3>
            <p className="mt-1 text-[15px] text-niebla">Un actor compromete más plata o se recorta un aporte.</p>
            <label className="mt-5 block text-[14px] font-medium" htmlFor="actor">
              Quién
            </label>
            <select id="actor" value={actor} onChange={(event) => setActor(event.target.value)} className={`${fieldBox} mt-2 h-12`}>
              {ACTORS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <p className="mt-5 text-[14px] font-medium">Cuánto</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {STEPS.map((step) => (
                <button key={step} onClick={() => setAmount(amount === step ? 0 : step)} className={pill(amount === step)}>
                  {step > 0 ? "Entran" : "Salen"} {money(Math.abs(step))}
                </button>
              ))}
            </div>
            <p
              className={`mt-5 min-h-[3.2em] rounded-2xl px-4 py-3 text-[15px] leading-relaxed ${
                amount === 0 ? "bg-papel text-niebla" : tooLow ? "bg-alerta-50 text-alerta" : "bg-bosque-50 text-bosque-800"
              }`}
              aria-live="polite"
            >
              {amount === 0 ? "Elige un monto para ver cómo quedarían los topes antes de registrarlo." : sentence()}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button onClick={register} disabled={amount === 0 || tooLow} className={button({ variant: "primary" })}>
                Registrar el cambio
              </button>
              {amount !== 0 ? (
                <button onClick={() => setAmount(0)} className={button({ variant: "secondary" })}>
                  Descartar
                </button>
              ) : null}
            </div>
            <p className="mt-4 text-[13px] text-niebla">Cada cambio queda en la bitácora con quién lo hizo y cuándo.</p>
          </div>

          <div className={`${card} p-6 md:p-7`}>
            <h3 className="font-display text-[20px] font-semibold tracking-[-0.02em]">Porcentaje de cada rubro</h3>
            <p className="mt-1 text-[15px] text-niebla">Quien coordina los reasigna cuando cambian las prioridades.</p>
            <ul className="mt-5 divide-y divide-linea">
              {rubros.map((rubro) => {
                const Icon = RUBRO_ICONS[rubro.id];
                const value = draftPcts[rubro.id];
                const change = (delta: number) =>
                  setDraft({ ...draftPcts, [rubro.id]: Math.max(0, Math.min(100, value + delta)) });
                return (
                  <li key={rubro.id} className="flex items-center gap-3 py-2.5">
                    <span className={`${iconTile} size-9 rounded-xl`}>
                      <Icon className="size-[17px]" aria-hidden />
                    </span>
                    <span className="flex-1 text-[15px] font-medium">{rubro.name}</span>
                    <button
                      onClick={() => change(-1)}
                      aria-label={`Bajar ${rubro.name}`}
                      className="grid size-9 place-items-center rounded-full ring-1 ring-linea transition-colors hover:bg-bosque-50"
                    >
                      <Minus className="size-4" />
                    </button>
                    <span className={`num w-14 text-center font-display text-[18px] font-semibold ${value !== pcts[rubro.id] ? "text-bosque-700" : ""}`}>
                      {value} %
                    </span>
                    <button
                      onClick={() => change(1)}
                      aria-label={`Subir ${rubro.name}`}
                      className="grid size-9 place-items-center rounded-full ring-1 ring-linea transition-colors hover:bg-bosque-50"
                    >
                      <Plus className="size-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className={`text-[14.5px] font-medium ${draftSum === 100 ? "text-bosque-700" : "text-alerta"}`}>
                {draftSum === 100 ? "Suman 100 %" : `Suman ${draftSum} %: deben sumar 100 %`}
              </p>
              <div className="flex gap-2">
                {draft ? (
                  <button onClick={() => setDraft(null)} className={button({ variant: "secondary", size: "sm" })}>
                    Descartar
                  </button>
                ) : null}
                <button onClick={savePcts} disabled={!draft || draftSum !== 100} className={button({ variant: "primary", size: "sm" })}>
                  Guardar porcentajes
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="cuadre" className="mt-14">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className={eyebrow}>Cuadre por rubro</p>
            <h2 id="cuadre" className={`${sectionTitle} mt-2`}>
              {pending ? "Así quedarían los rubros" : "Cómo va cada rubro"}
            </h2>
          </div>
          <p className="text-[15px] text-niebla">
            <span className="num font-semibold text-tinta">{money(round10(free))}</span> libres en el fondo
          </p>
        </div>
        <ul className="mt-6 space-y-3">
          {rubros.map((rubro) => (
            <RubroRow key={rubro.id} rubro={rubro} tope={shown[rubro.id]} before={pending ? now[rubro.id] : null} pct={draftPcts[rubro.id]} />
          ))}
        </ul>
      </section>

      <section className="mt-14 grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <div className={`${card} p-6 md:p-7`}>
          <p className={eyebrow}>Actores</p>
          <h2 className="mt-2 font-display text-[22px] font-semibold tracking-[-0.025em]">Quién puso la plata</h2>
          <ul className="mt-4 divide-y divide-linea">
            {ACTORS.map((item) => {
              const extra = demo.budget.filter((change) => change.actor === item.name).reduce((sum, change) => sum + change.amount, 0);
              return (
                <li key={item.id} className="flex items-start justify-between gap-4 py-3.5">
                  <div>
                    <p className="text-[15.5px] font-semibold">{item.name}</p>
                    <p className="mt-0.5 text-[13.5px] text-niebla">
                      {item.kind}. Respaldo: {item.backing.toLowerCase()}
                    </p>
                  </div>
                  <p className="num shrink-0 font-display text-[18px] font-semibold">{money(item.budget + extra)}</p>
                </li>
              );
            })}
          </ul>
          <p className="mt-3">
            <span className={chip("example")}>Ejemplo</span>
          </p>
        </div>

        <div className={`${card} p-6 md:p-7`}>
          <p className={eyebrow}>Bitácora</p>
          <h2 className="mt-2 font-display text-[22px] font-semibold tracking-[-0.025em]">Cada cambio queda registrado</h2>
          <ol className="relative mt-5 space-y-5 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-px before:bg-linea">
            {logOf(demo)
              .slice(0, 8)
              .map((entry, index) => (
                <li key={`${entry.at}-${index}`} className="relative pl-7">
                  <span className={`absolute top-1.5 left-0 size-[11px] rounded-full ring-4 ring-white ${index === 0 ? "bg-maiz-400" : "bg-bosque-200"}`} />
                  <p className="text-[13px] text-niebla">
                    {when(entry.at)}, {entry.who}
                  </p>
                  <p className="mt-0.5 text-[15px] leading-snug">{entry.what}</p>
                </li>
              ))}
          </ol>
        </div>
      </section>
    </>
  );
}

function Legend({ color, label, detail }: { color: string; label: string; detail: string }) {
  return (
    <li className="flex items-center gap-2">
      <span className={`size-2.5 rounded-full ${color}`} />
      <span className="font-semibold text-tinta">{label}</span>
      <span>{detail}</span>
    </li>
  );
}

function Stat({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className={`${card} p-5 md:p-6`}>
      <p className="text-[14px] text-niebla">{label}</p>
      <p className="num mt-2 font-display text-[1.55rem] leading-none font-semibold tracking-[-0.035em] md:text-[2rem]">{value}</p>
      <p className="mt-3 text-[13px] text-niebla md:text-[13.5px]">{detail}</p>
    </div>
  );
}

function RubroRow({ rubro, tope, before, pct }: { rubro: Rubro; tope: number; before: number | null; pct: number }) {
  const Icon = RUBRO_ICONS[rubro.id];
  const blocked = isBlocked(tope, rubro);
  const free = Math.max(0, tope - rubro.assigned);
  const tight = !blocked && free / tope < 0.15;
  const delta = before === null ? 0 : round10(tope - before);
  const share = (value: number) => `${Math.min(100, (value / tope) * 100)}%`;

  return (
    <li className={`${card} p-5 md:p-6`}>
      <div className="grid gap-5 md:grid-cols-[minmax(0,15rem)_1fr] md:items-center md:gap-8">
        <div className="flex items-center gap-3.5">
          <span className={iconTile}>
            <Icon className="size-5" aria-hidden />
          </span>
          <div>
            <p className="font-display text-[19px] font-semibold tracking-[-0.02em]">{rubro.name}</p>
            <p className="mt-1 flex flex-wrap items-center gap-1.5">
              <span className={chip("neutral")}>{pct} % del total</span>
              <span className={chip(blocked ? "alert" : tight ? "warn" : "ok")}>
                {blocked ? <Lock className="size-3" aria-hidden /> : <span className={dot(tight ? "warn" : "ok")} />}
                {blocked ? "Bloqueado" : tight ? "Casi lleno" : "Con cupo"}
              </span>
            </p>
          </div>
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-4">
            <p className="text-[14px] text-niebla">
              Tope <span className="num font-semibold text-tinta">{money(round10(tope))}</span>
              {delta !== 0 ? (
                <span className={`num ml-2 font-semibold ${delta > 0 ? "text-bosque-700" : "text-alerta"}`}>
                  {delta > 0 ? "+" : "−"}
                  {money(Math.abs(delta))}
                </span>
              ) : null}
            </p>
            <p className="num text-[14px] text-niebla">
              {blocked ? "Sin cupo para nuevas asignaciones" : <>Libre <span className="font-semibold text-tinta">{money(round10(free))}</span></>}
            </p>
          </div>
          <div
            className="relative mt-2.5 h-3 overflow-hidden rounded-full bg-linea"
            role="img"
            aria-label={`${rubro.name}: girado ${money(rubro.paid)}, facturado ${money(rubro.invoiced)}, asignado ${money(rubro.assigned)} de un tope de ${money(round10(tope))}`}
          >
            <span className="absolute inset-y-0 left-0 bg-bosque-200 transition-[width] duration-700 ease-salida" style={{ width: share(rubro.assigned) }} />
            <span className="absolute inset-y-0 left-0 bg-maiz-400 transition-[width] duration-700 ease-salida" style={{ width: share(rubro.invoiced) }} />
            <span className="absolute inset-y-0 left-0 bg-bosque-800 transition-[width] duration-700 ease-salida" style={{ width: share(rubro.paid) }} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1.5 text-[13.5px] text-niebla">
            <span>
              Asignado <span className="num font-semibold text-tinta">{money(rubro.assigned)}</span>
            </span>
            <span>
              Facturado <span className="num font-semibold text-tinta">{money(rubro.invoiced)}</span>
            </span>
            <span>
              Girado <span className="num font-semibold text-tinta">{money(rubro.paid)}</span>
            </span>
            <span className="ml-auto flex items-center gap-3">
              <Rule ok={rubro.invoiced <= rubro.assigned} label="Facturado ≤ asignado" />
              <Rule ok={rubro.assigned <= tope + 0.5} label="Asignado ≤ tope" />
            </span>
          </div>
        </div>
      </div>
    </li>
  );
}

function Rule({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1 font-medium ${ok ? "text-bosque-700" : "text-alerta"}`}>
      {ok ? <Check className="size-3.5" strokeWidth={2.6} aria-hidden /> : <X className="size-3.5" strokeWidth={2.6} aria-hidden />}
      {label}
    </span>
  );
}
