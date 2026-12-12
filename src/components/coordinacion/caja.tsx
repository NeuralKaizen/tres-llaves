"use client";

import { ArrowRight, ChevronDown } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useId, useMemo, useState, type FormEvent } from "react";

import { Cifra } from "@/components/base/cifra";
import { PageIntro } from "@/components/base/seccion";
import { usePanel } from "@/components/shell/panel-shell";
import { convocatoriasConCupo, joinY, simular, type ConvocatoriaCupo, type RubroSim } from "@/lib/coordinacion";
import { ACTORS, HOY } from "@/lib/datos";
import { addAporte } from "@/lib/demo";
import { dateLong, dateTiny, money, moneyLong, number, percent } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";
import { button, card, chip, field, fieldLabel, rows } from "@/lib/ui";
import { findActor, type Vista } from "@/lib/vista";

import { Avisos, Capitulo, SoloLectura, useAvisos, type Hecho } from "./partes";

/** Grises para los actores en la barra de la caja: un actor no es un estado, así que no lleva color. */
const GRISES = ["bg-tinta", "bg-[#3b4744]", "bg-[#66716e]", "bg-[#8c9592]", "bg-[#a3aba8]", "bg-[#bcc2bf]", "bg-[#cfd4d1]"];
const gris = (index: number) => GRISES[Math.min(index, GRISES.length - 1)];

/** Caja: la plata que entró, con su respaldo, quién la ejecuta y cuánto le queda. Aquí se registra un aporte nuevo. */
export function CoordinacionCaja() {
  const { emergencia, view } = usePanel();
  const closed = emergencia.status === "cerrada";
  const avisos = useAvisos();
  const total = view.totales.comprometido;
  const libre = Math.max(total - view.totales.asignado, 0);
  const actores = new Set(view.aportes.map((aporte) => aporte.actor)).size;

  return (
    <div>
      <PageIntro
        title="La plata que entró y quién la ejecuta"
        lead={`${number(actores)} actores comprometieron plata para esta emergencia. Cada aporte entra con el documento que lo respalda y sube los topes de todos los rubros.`}
        aside={<Cifra label="Comprometido" value={total} note={`${money(libre)} sin asignar`} />}
      />
      {closed ? (
        <>
          <SoloLectura end={emergencia.end} />
          <div className="h-16" />
        </>
      ) : null}

      <Aportes view={view} closed={closed} />
      {closed ? null : <Registrar view={view} avisos={avisos.items} onDone={avisos.add} onClose={avisos.close} />}
      <Ejecutores view={view} />
    </div>
  );
}

/** Lo que comprometió cada actor: una barra con la caja entera y una fila por aporte, con su respaldo. */
function Aportes({ view, closed }: { view: Vista; closed: boolean }) {
  const reduce = useReducedMotion();
  const total = view.totales.comprometido;
  const aportes = [...view.aportes].sort((a, b) => b.amount - a.amount);
  return (
    <Capitulo
      id="aportes"
      tono="blanco"
      title="Lo que comprometió cada actor"
      lead="Una resolución, un decreto, un convenio o una carta: sin respaldo, la plata no entra a la caja."
    >
      <div
        className="flex h-14 gap-0.5 overflow-hidden rounded-[18px]"
        role="img"
        aria-label={`La caja por actor: ${aportes.map((aporte) => `${findActor(aporte.actor)?.name ?? aporte.actor} ${money(aporte.amount)}`).join(", ")}`}
      >
        {aportes.map((aporte, index) => {
          const nuevo = aporte.date === HOY && !closed;
          return (
            <motion.div
              key={aporte.id}
              title={`${findActor(aporte.actor)?.name ?? aporte.actor}: ${money(aporte.amount)}`}
              className={`h-full min-w-[3px] ${gris(index)}`}
              initial={nuevo && !reduce ? { width: 0 } : false}
              animate={{ width: `${(aporte.amount / total) * 100}%` }}
              transition={{ duration: 0.9, ease: easeSalida }}
            />
          );
        })}
      </div>

      <div className="mt-10 hidden grid-cols-[minmax(0,1.2fr)_minmax(0,1.3fr)_7rem_9rem] gap-x-8 px-3 pb-3 text-[13px] font-medium text-niebla md:grid">
        <span>Actor</span>
        <span>Respaldo</span>
        <span>Fecha</span>
        <span className="text-right">Monto</span>
      </div>
      <ul className={`${rows} mt-6 md:mt-0`}>
        {aportes.map((aporte, index) => {
          const actor = findActor(aporte.actor);
          const via = aporte.via ? findActor(aporte.via) : undefined;
          const nuevo = aporte.date === HOY && !closed;
          return (
            <motion.li
              key={aporte.id}
              layout={reduce ? false : "position"}
              initial={nuevo && !reduce ? { opacity: 0, y: -12 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: easeSalida }}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8 gap-y-1.5 py-5 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.3fr)_7rem_9rem] md:px-3"
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className={`size-3 shrink-0 rounded-[4px] ${gris(index)}`} aria-hidden />
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2 text-[16px] font-semibold text-tinta">
                    {actor?.name ?? aporte.actor}
                    {nuevo ? <span className={chip("neutral")}>Entró hoy</span> : null}
                  </span>
                  <span className="block text-[14px] text-niebla">{actor?.kind}</span>
                </span>
              </span>
              <span className="order-last col-span-2 min-w-0 pl-6 text-[15px] text-tinta md:order-none md:col-span-1 md:pl-0">
                {aporte.backing}
                {aporte.note || via ? <span className="block text-[14px] text-niebla">{aporte.note ?? `Lo ejecuta ${via?.name}`}</span> : null}
              </span>
              <span className="num hidden text-[14px] text-niebla md:block">{dateTiny(aporte.date)}</span>
              <span className="text-right">
                <span className="num block font-display text-[20px] font-semibold tracking-[-0.02em] text-tinta">{money(aporte.amount)}</span>
                <span className="num block text-[13.5px] text-niebla">
                  {percent(aporte.amount, total) > 0 ? `${percent(aporte.amount, total)} % del total` : "Menos de 1 % del total"}
                </span>
              </span>
            </motion.li>
          );
        })}
      </ul>
      <div className="flex items-baseline justify-between pt-5 md:px-3">
        <span className="text-[15px] font-semibold text-tinta">Total comprometido</span>
        <span className="num font-display text-[26px] font-semibold tracking-[-0.03em] text-tinta">{money(total)}</span>
      </div>
    </Capitulo>
  );
}

/** "1.000", "2,5" o "1000" a millones. */
const parseMillones = (raw: string) => {
  const clean = raw.replace(/\s|\$/g, "").replace(/\./g, "").replace(",", ".");
  const value = Number(clean);
  return Number.isFinite(value) && value > 0 ? value : 0;
};

/**
 * Registrar un aporte: a la izquierda la papeleta (quién, cuánto, con qué respaldo); a la derecha, en vivo, lo que
 * ese aporte le hace a la caja y a la plata libre de cada rubro antes de guardarlo.
 */
function Registrar({
  view,
  avisos,
  onDone,
  onClose,
}: {
  view: Vista;
  avisos: Hecho[];
  onDone: (hecho: Omit<Hecho, "id">) => void;
  onClose: (id: string) => void;
}) {
  const { account, emergencia } = usePanel();
  const ids = { actor: useId(), amount: useId(), backing: useId() };
  const [actor, setActor] = useState("");
  const [raw, setRaw] = useState("");
  const [backing, setBacking] = useState("");
  const amount = parseMillones(raw);
  const ready = actor !== "" && amount > 0 && backing.trim().length >= 4;
  const total = view.totales.comprometido;

  const sim = useMemo(() => simular(view, { extra: amount }), [view, amount]);
  const pendientes = convocatoriasConCupo(view, sim).filter((item) => !item.before.fits);
  // El rubro que más importa mostrar: el de una convocatoria sin cupo, o uno sin cupo, o el que menos tiene libre.
  const focus =
    sim.find((row) => row.id === pendientes[0]?.rubro) ?? sim.find((row) => row.before.blocked) ?? [...sim].sort((a, b) => a.before.free - b.before.free)[0];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    const name = findActor(actor)?.name ?? actor;
    addAporte(
      { id: `${emergencia.code}-${actor}-${view.aportes.length + 1}`, actor, amount, backing: backing.trim(), date: HOY, emergencia: emergencia.id },
      account.name,
      `Registró el aporte de ${name}: ${money(amount)} con ${backing.trim()}`,
    );
    onDone({
      tone: "ok",
      text: `Registraste el aporte de ${name}: ${money(amount)}. El total sube a ${money(total + amount)}${focus ? ` y ${focus.name.toLowerCase()} queda con ${money(focus.after.free)} libres` : ""}. Ya está en la lista de aportes.`,
    });
    setActor("");
    setRaw("");
    setBacking("");
  };

  return (
    <Capitulo
      id="aporte"
      tono="noche"
      title="Registrar un aporte"
      lead="Cuando un actor compromete plata nueva, regístrala con su respaldo. Antes de guardar ves cómo suben la caja y la plata libre de cada rubro."
    >
      <Avisos dark items={avisos} onClose={onClose} />
      <div className="grid gap-12 lg:grid-cols-[minmax(0,25rem)_minmax(0,1fr)] lg:gap-16">
        <form onSubmit={submit} className={`${card} space-y-6 self-start p-7 text-tinta md:p-8`}>
          <div>
            <label htmlFor={ids.actor} className={fieldLabel}>
              Quién aporta
            </label>
            <div className="relative">
              <select id={ids.actor} value={actor} onChange={(event) => setActor(event.target.value)} className={`${field} appearance-none pr-11`}>
                <option value="">Elige un actor</option>
                {ACTORS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-niebla" aria-hidden />
            </div>
          </div>
          <div>
            <label htmlFor={ids.amount} className={fieldLabel}>
              Cuánto, en millones de pesos
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[15px] text-niebla">$</span>
              <input
                id={ids.amount}
                inputMode="decimal"
                value={raw}
                onChange={(event) => setRaw(event.target.value)}
                placeholder="1.000"
                className={`${field} num pr-12 pl-8`}
                aria-describedby={`${ids.amount}-ayuda`}
              />
              <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[15px] text-niebla">M</span>
            </div>
            <p id={`${ids.amount}-ayuda`} className="mt-2 text-[13.5px] text-niebla">
              {amount > 0 ? `Son ${moneyLong(amount)} de pesos.` : "Escribe 1.000 para mil millones de pesos."}
            </p>
          </div>
          <div>
            <label htmlFor={ids.backing} className={fieldLabel}>
              Qué lo respalda
            </label>
            <input id={ids.backing} value={backing} onChange={(event) => setBacking(event.target.value)} placeholder="Resolución 0412 de 2026" className={field} />
          </div>
          <p className="text-[14px] text-niebla">Entra con fecha de hoy, {dateLong(HOY)}, y queda en la bitácora.</p>
          <button type="submit" disabled={!ready} className={button()}>
            Registrar el aporte
          </button>
        </form>

        <Efecto total={total} amount={amount} sim={sim} focus={focus} pendientes={pendientes} />
      </div>
    </Capitulo>
  );
}

/** Lo que le hace el aporte a la caja: el total que crece y la plata libre de cada rubro, en vivo mientras escribes. */
function Efecto({
  total,
  amount,
  sim,
  focus,
  pendientes,
}: {
  total: number;
  amount: number;
  sim: RubroSim[];
  focus: RubroSim | undefined;
  pendientes: ConvocatoriaCupo[];
}) {
  const reduce = useReducedMotion();
  const after = total + amount;
  const maxFree = Math.max(...sim.map((row) => row.after.free), 1);
  return (
    <div aria-live="polite" className="min-w-0">
      <p className="text-[15px] text-white/60">{amount > 0 ? "Con este aporte, la caja queda en" : "Hoy la caja tiene"}</p>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={after}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -14 }}
            transition={{ duration: 0.3, ease: easeSalida }}
            className="num inline-block font-display text-[clamp(3rem,5.6vw,5rem)] leading-[0.95] font-semibold tracking-[-0.05em] text-white"
          >
            {money(after)}
          </motion.span>
        </AnimatePresence>
        {amount > 0 ? <span className="num text-[18px] text-white/55">antes {money(total)}</span> : null}
      </p>

      <div className="mt-6 flex h-5 overflow-hidden rounded-full bg-white/10" aria-hidden>
        <div className="h-full bg-white/35 transition-[width] duration-500 ease-out" style={{ width: `${(total / after) * 100}%` }} />
        <div className="h-full border-l-2 border-noche bg-white transition-[width] duration-500 ease-out" style={{ width: `${(amount / after) * 100}%` }} />
      </div>
      <p className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-[13.5px] text-white/60">
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-5 rounded-full bg-white/35" aria-hidden />
          Lo comprometido
        </span>
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-5 rounded-full bg-white" aria-hidden />
          {amount > 0 ? `Este aporte, ${money(amount)}` : "Este aporte"}
        </span>
      </p>

      {amount > 0 && focus ? (
        <p className="mt-8 max-w-[40rem] text-[clamp(1.15rem,1.5vw,1.35rem)] leading-snug text-white">
          Con este aporte el total sube a {money(after)} y {focus.name.toLowerCase()} queda con {money(focus.after.free)} libres.
        </p>
      ) : (
        <p className="mt-8 max-w-[40rem] text-[17px] leading-snug text-white/70">Escribe el monto y mira cómo sube la plata libre de cada rubro antes de registrarlo.</p>
      )}

      <p className="mt-8 text-[14px] font-medium text-white/60">Plata libre por rubro</p>
      <ul className="mt-2 divide-y divide-white/10 border-y border-white/10">
        {sim.map((row) => {
          const unblocks = row.before.blocked && !row.after.blocked;
          return (
            <li key={row.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2 py-3.5 md:grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_11.5rem]">
              <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="text-[15px] font-medium text-white">{row.name}</span>
                <AnimatePresence initial={false}>
                  {unblocks ? (
                    <motion.span key="ok" initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
                      <span className={chip("ok")}>Se desbloquea</span>
                    </motion.span>
                  ) : null}
                </AnimatePresence>
                {row.after.blocked ? <span className={chip("alerta")}>Sin cupo</span> : null}
              </span>
              <span className="order-last col-span-2 flex h-2.5 overflow-hidden rounded-full bg-white/[0.06] md:order-none md:col-span-1" aria-hidden>
                <span className="h-full bg-white/35" style={{ width: `${(Math.max(row.before.free, 0) / maxFree) * 100}%` }} />
                <span className="h-full bg-white transition-[width] duration-500 ease-out" style={{ width: `${(Math.max(row.after.free - row.before.free, 0) / maxFree) * 100}%` }} />
              </span>
              <span className="flex items-center justify-end gap-2.5 text-[14.5px]">
                {amount > 0 ? (
                  <>
                    <span className="num text-white/50">{money(row.before.free)}</span>
                    <ArrowRight className="size-3.5 text-white/50" aria-label="pasa a" />
                  </>
                ) : null}
                <span className="num min-w-[4.5rem] text-right font-semibold text-white">{money(row.after.free)}</span>
              </span>
            </li>
          );
        })}
      </ul>

      {pendientes.length ? (
        <ul className="mt-6 space-y-2">
          {pendientes.map((item) => (
            <li key={item.convocatoria.id} className="text-[15px] leading-snug text-white/75">
              La convocatoria de {number(item.convocatoria.qty)} {item.convocatoria.unit} para {item.convocatoria.necesidadVista?.municipioName} (unos {money(item.cost)}){" "}
              {item.after.fits ? (
                <span className="font-semibold text-white">ya cabe.</span>
              ) : (
                `todavía no cabe: a ${item.rubro === focus?.id ? focus.name.toLowerCase() : "su rubro"} le faltan ${money(item.cost - item.after.free)}.`
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Quién ejecuta la plata: lo que maneja, lo que ya giró, lo asignado sin girar y su saldo. */
function Ejecutores({ view }: { view: Vista }) {
  const ejecutores = view.actores.filter((item) => item.manages > 0).sort((a, b) => b.manages - a.manages);
  const max = Math.max(...ejecutores.map((item) => item.manages), 1);
  const confiados = view.aportes.filter((aporte) => aporte.via);
  return (
    <Capitulo
      id="ejecutores"
      tono="papel"
      title="Quién ejecuta la plata"
      lead="Lo que maneja cada actor es su aporte más lo que otros le confiaron. Su saldo es lo que todavía puede asignar."
      last
    >
      <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13.5px] text-niebla md:justify-end">
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-5 rounded-full bg-bosque-700" aria-hidden />
          Girado
        </span>
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-5 rounded-full bg-tinta" aria-hidden />
          Asignado sin girar
        </span>
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-5 rounded-full bg-piedra ring-1 ring-linea ring-inset" aria-hidden />
          Saldo
        </span>
      </div>
      <ul className={rows}>
        {ejecutores.map((item) => {
          const sinGirar = Math.max(item.assigned - item.paid, 0);
          return (
            <li key={item.actor.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8 gap-y-3 py-6 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_10rem] md:px-3">
              <span className="min-w-0">
                <span className="block text-[16px] font-semibold text-tinta">{item.actor.name}</span>
                <span className="num block text-[14px] text-niebla">Maneja {money(item.manages)}</span>
              </span>
              <span className="order-last col-span-2 md:order-none md:col-span-1">
                <span
                  className="flex h-3 overflow-hidden rounded-full bg-piedra transition-[width] duration-700"
                  style={{ width: `${(item.manages / max) * 100}%` }}
                  role="img"
                  aria-label={`Girado ${money(item.paid)}, asignado sin girar ${money(sinGirar)}, saldo ${money(item.balance)}`}
                >
                  <span className="h-full bg-bosque-700" style={{ width: `${percent(item.paid, item.manages)}%` }} />
                  <span className="h-full border-l-2 border-papel bg-tinta" style={{ width: `${percent(sinGirar, item.manages)}%` }} />
                </span>
                <span className="mt-2 block text-[13.5px] text-niebla">
                  Giró {money(item.paid)}
                  {sinGirar >= 0.5 ? ` y tiene ${money(sinGirar)} asignados sin girar` : " y no tiene nada asignado sin girar"}
                </span>
              </span>
              <span className="text-right">
                <span className="block text-[13px] text-niebla">Saldo</span>
                <span className="num font-display text-[24px] font-semibold tracking-[-0.03em] text-tinta">{money(item.balance)}</span>
              </span>
            </li>
          );
        })}
      </ul>
      {confiados.length ? (
        <p className="mt-5 text-[15px] text-niebla">
          {joinY(
            confiados.map(
              (aporte) => `Los ${money(aporte.amount)} de ${findActor(aporte.actor)?.name.toLowerCase() ?? aporte.actor} los ejecuta ${findActor(aporte.via ?? "")?.name ?? aporte.via}`,
            ),
          )}
          .
        </p>
      ) : null}
    </Capitulo>
  );
}
