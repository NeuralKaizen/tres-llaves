"use client";

import { ArrowRight, Minus, Plus, Undo2 } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useId, useMemo, useState, type FormEvent, type ReactNode } from "react";

import { PageIntro } from "@/components/base/seccion";
import { usePanel } from "@/components/shell/panel-shell";
import {
  aCien,
  bandaDe,
  convocatoriasConCupo,
  describirCambio,
  joinY,
  repartoPara,
  samePcts,
  simular,
  sinCupo,
  sumPcts,
  type ConvocatoriaCupo,
  type Pcts,
  type RubroSim,
} from "@/lib/coordinacion";
import { EMERGENCIAS } from "@/lib/datos";
import { setPcts } from "@/lib/demo";
import { useVista } from "@/lib/flujos";
import { BANDS, dateShort, money, NEW_COMPANY_CAP, number, RUBRO_IDS, RUBRO_NAMES, type RubroId } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";
import { button, chip, container, rows } from "@/lib/ui";
import type { Vista } from "@/lib/vista";

import { Avisos, Capitulo, RubroTile, SoloLectura, useAvisos, type Hecho } from "./partes";

const STRIPES = "bg-[repeating-linear-gradient(135deg,var(--color-humo)_0_4px,transparent_4px_8px)]";
const lower = (id: RubroId) => RUBRO_NAMES[id].toLowerCase();
const puntos = (n: number) => `${number(n)} ${n === 1 ? "punto" : "puntos"}`;

/** Tonos de un mismo gris para los rubros: el rubro no es un estado, así que no lleva color (como en la portada). */
const SHADE: Record<RubroId, string> = {
  agua: "bg-tinta text-white",
  albergue: "bg-[#3b4744] text-white",
  salud: "bg-[#66716e] text-white",
  alimentacion: "bg-[#a3aba8] text-tinta",
  aseo: "bg-[#cfd4d1] text-tinta",
};

/** Plan y topes: cómo se reparte la plata entre rubros, con la simulación en vivo antes de guardar. */
export function CoordinacionPlan() {
  const { emergencia } = usePanel();
  const params = useSearchParams();
  const avisos = useAvisos();
  if (emergencia.status === "cerrada") return <PlanCerrado />;
  return <PlanEditor key={emergencia.id} ajustar={params.get("ajustar")} avisos={avisos.items} onSaved={avisos.add} onClose={avisos.close} />;
}

/* ---------- Editor ---------- */

function PlanEditor({
  ajustar,
  avisos,
  onSaved,
  onClose,
}: {
  ajustar: string | null;
  avisos: Hecho[];
  onSaved: (hecho: Omit<Hecho, "id">) => void;
  onClose: (id: string) => void;
}) {
  const { emergencia, view } = usePanel();
  const router = useRouter();
  const reduce = useReducedMotion();
  const motivoId = useId();

  // Si viene de Hoy con una convocatoria sin cupo, arranca con el reparto en el que esa convocatoria cabe.
  const [target] = useState(() => sinCupo(view).find((item) => item.convocatoria.id === ajustar));
  const [draft, setDraft] = useState<Pcts>(() => (target ? (repartoPara(view, target.rubro, target.cost) ?? view.pcts) : view.pcts));
  const [motivo, setMotivo] = useState("");

  const origen = EMERGENCIAS.find((item) => item.id === emergencia.suggestedFrom);
  const origenView = useVista(origen?.id ?? emergencia.id);
  const sugerencia = origen ? aCien(origenView.calificacion.reparto) : null;

  const sim = useMemo(() => simular(view, { pcts: draft }), [view, draft]);
  const convocatorias = convocatoriasConCupo(view, sim);
  const total = sumPcts(draft);
  const changed = !samePcts(draft, view.pcts);
  const ready = changed && total === 100 && motivo.trim().length >= 4;
  const comprometido = view.totales.comprometido;
  const scale = Math.max(...sim.map((row) => Math.max(row.before.tope, row.after.tope, row.assigned))) * 1.08;
  const status = total === 100 ? (changed ? "Listo para guardar" : "Sin cambios") : total > 100 ? `Sobran ${puntos(total - 100)}` : `Faltan ${puntos(100 - total)}`;

  const set = (id: RubroId, value: number) => setDraft((current) => ({ ...current, [id]: Math.min(Math.max(Math.round(value), 0), 100) }));

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    const efectos = [
      ...sim.filter((row) => row.before.blocked && !row.after.blocked).map((row) => `${row.name} queda con ${money(row.after.free)} libres`),
      ...sim.filter((row) => !row.before.blocked && row.after.blocked).map((row) => `${row.name} queda sin cupo`),
      ...convocatorias
        .filter((item) => !item.before.fits && item.after.fits)
        .map((item) => `la convocatoria de ${number(item.convocatoria.qty)} ${item.convocatoria.unit} ya cabe`),
    ];
    setPcts(emergencia.id, draft, `${describirCambio(view.pcts, draft)}: ${motivo.trim()}`);
    onSaved({
      tone: "ok",
      text: `Guardaste el reparto. ${efectos.length ? `${joinY(efectos).replace(/^./, (c) => c.toUpperCase())}.` : "Los topes nuevos ya se ven en la página pública."}`,
      href: `/emergencias/${emergencia.id}/plata`,
      hrefLabel: "Ver los topes públicos",
    });
    setMotivo("");
    if (ajustar) router.replace("/coordinacion/plan", { scroll: false });
  };

  return (
    <div>
      <PageIntro
        title="Cómo se reparte la plata entre rubros"
        lead={`Cada rubro recibe su porcentaje de los ${money(comprometido)} comprometidos y nunca menos de lo que ya asignó. Mueve los porcentajes y mira qué pasa antes de guardar.`}
      />

      <Capitulo
        id="reparto"
        tono="blanco"
        title="El reparto, en vivo"
        lead="Arrastra o usa los botones. Los topes se recalculan al instante; un rubro con menos de un millón libre queda sin cupo."
        action={
          <div className="text-right" aria-live="polite">
            <p className="text-[14px] font-medium text-niebla">Suman</p>
            <p className={`mt-1 num font-display text-[52px] leading-none font-semibold tracking-[-0.045em] ${total === 100 ? "text-tinta" : "text-alerta"}`}>
              {total} %
            </p>
            <p className={`mt-1.5 text-[14px] ${total === 100 ? "text-niebla" : "font-semibold text-alerta"}`}>{status}</p>
          </div>
        }
      >
        <Avisos items={avisos} onClose={onClose} />
        {target && changed ? (
          <p className="mb-8 rounded-[20px] bg-piedra px-6 py-5 text-[16px] leading-snug text-tinta">
            Cargamos un reparto en el que cabe la convocatoria de {number(target.convocatoria.qty)} {target.convocatoria.unit} para{" "}
            {target.convocatoria.necesidadVista?.municipioName}: {lower(target.rubro)} sube a {draft[target.rubro]} %. Revísalo, escribe por qué y guárdalo.
          </p>
        ) : null}

        <RepartoVivo draft={draft} total={total} />

        <div className="mt-12 mb-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13.5px] text-niebla lg:justify-end">
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-5 rounded-full bg-tinta" aria-hidden />
            Asignado
          </span>
          <span className="flex items-center gap-2">
            <span className={`h-2.5 w-5 rounded-full ring-1 ring-humo ring-inset ${STRIPES}`} aria-hidden />
            Libre
          </span>
          <span className="flex items-center gap-2">
            <span className="h-4 w-0.5 rounded-full bg-niebla" aria-hidden />
            Tope de hoy, si cambia
          </span>
        </div>
        <ul className={rows}>
          {sim.map((row) => (
            <RubroFila
              key={row.id}
              row={row}
              scale={scale}
              control={
                <Deslizador
                  name={row.name}
                  value={draft[row.id]}
                  onChange={(value) => set(row.id, value)}
                  note={draft[row.id] !== view.pcts[row.id] ? `Hoy ${view.pcts[row.id]} %` : sugerencia ? `Sugerido ${sugerencia[row.id]} %` : undefined}
                />
              }
            />
          ))}
        </ul>
      </Capitulo>

      {convocatorias.length > 0 ? (
        <Capitulo
          id="convocatorias"
          tono="piedra"
          title="Qué convocatorias caben"
          lead="Una convocatoria se puede asignar si su rubro tiene plata libre para pagarla al precio de referencia. Cambia con el reparto que estás armando."
        >
          <ul className="divide-y divide-humo/40 border-y border-humo/40">
            {convocatorias.map((item) => (
              <ConvocatoriaFila key={item.convocatoria.id} item={item} view={view} draft={draft} onAjustar={setDraft} />
            ))}
          </ul>
        </Capitulo>
      ) : null}

      {origen && sugerencia ? (
        <Capitulo
          id="sugerencia"
          tono="papel"
          title="La sugerencia de una emergencia parecida"
          lead={`Las ${origen.name.charAt(0).toLowerCase()}${origen.name.slice(1)} se cerraron con este reparto de lo que asignaron. Esta emergencia arrancó con él; así se compara con tu reparto.`}
          action={
            <button type="button" onClick={() => setDraft(sugerencia)} disabled={samePcts(draft, sugerencia)} className={button({ variant: "secondary", size: "sm" })}>
              <Undo2 className="size-4" aria-hidden />
              Volver a la sugerencia
            </button>
          }
        >
          <Sugerencia sugerencia={sugerencia} draft={draft} />
        </Capitulo>
      ) : null}

      {/* Con la barra de guardar abierta, el último capítulo deja aire para que no tape nada. */}
      <ReglaDelTiempo view={view} roomForBar={changed} />

      <AnimatePresence>
        {changed ? (
          <motion.div
            key="guardar"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 80 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 80 }}
            transition={{ duration: 0.5, ease: easeSalida }}
            className="fixed inset-x-0 bottom-0 z-40 pb-5"
          >
            <div className={container}>
              <form
                onSubmit={save}
                className="flex flex-col gap-4 rounded-[24px] bg-noche p-4 text-white shadow-[0_30px_80px_-30px_rgba(15,21,19,0.6)] ring-1 ring-white/10 lg:flex-row lg:items-end lg:p-5"
              >
                <div className="shrink-0 lg:w-[11rem] lg:pb-1 lg:pl-2">
                  <p className="text-[13px] text-white/60">Suman</p>
                  <p className={`num font-display text-[28px] leading-none font-semibold tracking-[-0.03em] ${total === 100 ? "text-white" : "text-[#ffb4aa]"}`}>{total}&nbsp;%</p>
                  <p className={`mt-1 text-[13px] ${total === 100 ? "text-white/60" : "text-[#ffb4aa]"}`}>
                    {total !== 100 ? status : motivo.trim().length < 4 ? "Falta el motivo" : "Listo para guardar"}
                  </p>
                </div>
                <div className="min-w-0 flex-1">
                  <label htmlFor={motivoId} className="mb-1.5 block text-[13.5px] font-medium text-white/80">
                    ¿Por qué cambias el reparto?
                  </label>
                  <input
                    id={motivoId}
                    value={motivo}
                    onChange={(event) => setMotivo(event.target.value)}
                    placeholder="Ej.: una convocatoria no cabía en su rubro"
                    className="h-12 w-full rounded-2xl bg-white/10 px-4 text-[15px] text-white ring-1 ring-white/15 outline-none ring-inset placeholder:text-white/40 focus:ring-2 focus:ring-white"
                  />
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(view.pcts);
                      setMotivo("");
                    }}
                    className={button({ variant: "outlineLight" })}
                  >
                    Deshacer
                  </button>
                  <button type="submit" disabled={!ready} className={button({ variant: "light" })}>
                    Guardar el reparto
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/* ---------- Piezas ---------- */

/** El reparto entero en una barra: cada rubro su tramo, que se estira o se encoge mientras mueves los porcentajes. */
function RepartoVivo({ draft, total }: { draft: Pcts; total: number }) {
  const span = Math.max(total, 100);
  return (
    <div className="relative">
      <div
        className="flex h-16 overflow-hidden rounded-[18px] bg-piedra"
        role="img"
        aria-label={`Reparto: ${RUBRO_IDS.map((id) => `${RUBRO_NAMES[id]} ${draft[id]} %`).join(", ")}`}
      >
        {RUBRO_IDS.map((id) => (
          <div
            key={id}
            className={`flex min-w-0 items-center overflow-hidden border-r-2 border-white px-3 transition-[width] duration-500 ease-out last:border-r-0 ${SHADE[id]}`}
            style={{ width: `${(draft[id] / span) * 100}%` }}
          >
            <span className="truncate text-[13.5px] font-semibold whitespace-nowrap">{draft[id] >= 12 ? `${RUBRO_NAMES[id]} ${draft[id]} %` : `${draft[id]} %`}</span>
          </div>
        ))}
        {total < 100 ? (
          <div
            className="flex items-center justify-center rounded-r-[18px] border-2 border-dashed border-alerta/60 text-[13px] font-semibold text-alerta transition-[width] duration-500"
            style={{ width: `${((100 - total) / span) * 100}%` }}
          >
            {100 - total >= 4 ? `Faltan ${100 - total}` : ""}
          </div>
        ) : null}
      </div>
      {total > 100 ? (
        <span className="absolute -top-3 -bottom-3 w-0.5 rounded-full bg-alerta transition-[left] duration-500" style={{ left: `${(100 / span) * 100}%` }} aria-hidden>
          <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-[12.5px] font-semibold whitespace-nowrap text-alerta">100 %</span>
        </span>
      ) : null}
    </div>
  );
}

/** Un deslizador con botones de un punto para mover el porcentaje de un rubro. */
function Deslizador({ name, value, onChange, note }: { name: string; value: number; onChange: (value: number) => void; note?: string }) {
  const round = "grid size-8 shrink-0 place-items-center rounded-full bg-white text-tinta ring-1 ring-linea transition-shadow ring-inset hover:ring-humo disabled:opacity-40";
  const max = Math.max(60, value);
  return (
    <div className="w-full lg:w-[16rem]">
      <div className="flex items-baseline justify-between gap-3">
        <output className="num font-display text-[32px] leading-none font-semibold tracking-[-0.035em] text-tinta">
          {value}
          <span className="text-[17px] tracking-normal"> %</span>
        </output>
        <span className="text-[13px] text-niebla">{note ?? ""}</span>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <button type="button" onClick={() => onChange(value - 1)} disabled={value <= 0} className={round} aria-label={`Bajar ${name.toLowerCase()} un punto`}>
          <Minus className="size-3.5" strokeWidth={2.4} aria-hidden />
        </button>
        <input
          type="range"
          min={0}
          max={max}
          step={1}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          aria-label={`Porcentaje de ${name.toLowerCase()}`}
          aria-valuetext={`${value} %`}
          className="h-2 min-w-0 flex-1 cursor-pointer accent-tinta"
        />
        <button type="button" onClick={() => onChange(value + 1)} disabled={value >= 100} className={round} aria-label={`Subir ${name.toLowerCase()} un punto`}>
          <Plus className="size-3.5" strokeWidth={2.4} aria-hidden />
        </button>
      </div>
    </div>
  );
}

/** Un rubro: su control, la barra de asignado y libre contra su tope, y la plata libre que le queda. */
function RubroFila({ row, scale, control }: { row: RubroSim; scale: number; control: ReactNode }) {
  const reduce = useReducedMotion();
  const at = (value: number) => `${(Math.max(value, 0) / scale) * 100}%`;
  const moved = Math.abs(row.after.tope - row.before.tope) >= 0.5;
  const unblocks = row.before.blocked && !row.after.blocked;
  const status = unblocks
    ? { key: "unblocks", node: <span className={`${chip("ok")} bg-white!`}>Se desbloquea</span> }
    : !row.before.blocked && row.after.blocked
      ? { key: "blocks", node: <span className={chip("alerta")}>Queda sin cupo</span> }
      : row.after.blocked
        ? { key: "blocked", node: <span className={chip("alerta")}>Sin cupo</span> }
        : moved
          ? { key: "moved", node: <span className="text-[13.5px] text-niebla">Hoy {money(row.before.free)}</span> }
          : null;

  return (
    <li
      className={`grid grid-cols-[minmax(0,1fr)] items-center gap-x-10 gap-y-5 py-7 transition-colors duration-500 md:grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,12rem)_auto_minmax(0,1fr)_10rem] lg:px-4 ${
        unblocks ? "rounded-[20px] bg-bosque-50 max-lg:-mx-3 max-lg:px-3" : ""
      }`}
    >
      <div className="flex min-w-0 items-center gap-4">
        <RubroTile rubro={row.id} />
        <div className="min-w-0">
          <p className="text-[16.5px] font-semibold text-tinta">{row.name}</p>
          <p className="num text-[14px] text-niebla">Asignado {money(row.assigned)}</p>
        </div>
      </div>
      {control}
      <div className="min-w-0 md:col-span-2 lg:col-span-1">
        <div className="relative h-3.5">
          <div className="absolute inset-0 overflow-hidden rounded-full bg-piedra">
            <div className="absolute inset-y-0 left-0 bg-tinta" style={{ width: at(row.assigned) }} />
            <div className={`absolute inset-y-0 ${STRIPES} transition-[width] duration-500 ease-out`} style={{ left: at(row.assigned), width: at(row.after.tope - row.assigned) }} />
          </div>
          {moved ? <span className="absolute -top-1.5 h-[26px] w-0.5 -translate-x-1/2 rounded-full bg-niebla" style={{ left: at(row.before.tope) }} aria-hidden /> : null}
        </div>
        <p className="mt-2.5 flex flex-wrap items-center gap-x-1.5 text-[13.5px] text-niebla">
          Tope <span className="num text-tinta">{money(row.before.tope)}</span>
          {moved ? (
            <>
              <ArrowRight className="size-3.5" aria-label="pasa a" />
              <span className="num font-semibold text-tinta">{money(row.after.tope)}</span>
            </>
          ) : null}
        </p>
      </div>
      <div className="flex items-center justify-between gap-3 md:col-span-2 lg:col-span-1 lg:block lg:text-right">
        <p className="num font-display text-[28px] leading-none font-semibold tracking-[-0.03em] text-tinta">
          {money(row.after.free)}
          <span className="ml-1.5 font-sans text-[14px] font-medium tracking-normal text-niebla">libres</span>
        </p>
        <div className="h-7 lg:mt-2">
          <AnimatePresence mode="wait" initial={false}>
            {status ? (
              <motion.span
                key={status.key}
                className="inline-block"
                initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35, ease: easeSalida }}
              >
                {status.node}
              </motion.span>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </li>
  );
}

/** Una convocatoria abierta: lo que cuesta, lo que tiene libre su rubro y si cabe con el reparto que estás armando. */
function ConvocatoriaFila({ item, view, draft, onAjustar }: { item: ConvocatoriaCupo; view: Vista; draft: Pcts; onAjustar: (pcts: Pcts) => void }) {
  const { convocatoria, rubro, cost } = item;
  const moved = Math.abs(item.after.free - item.before.free) >= 0.5;
  const reparto = item.after.fits ? null : repartoPara(view, rubro, cost, draft);
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-5 gap-y-4 py-6 lg:grid-cols-[auto_minmax(0,1fr)_8rem_minmax(0,13rem)_8rem] lg:gap-x-8 lg:px-3">
      <RubroTile rubro={rubro} bg="bg-white" />
      <div className="min-w-0">
        <p className="text-[16.5px] font-semibold text-tinta">
          {number(convocatoria.qty)} {convocatoria.unit}
          <span className="font-normal text-niebla"> para {convocatoria.necesidadVista?.municipioName}</span>
        </p>
        <p className="text-[14px] text-niebla">
          {convocatoria.buyerName}. Cierra el {dateShort(convocatoria.closes)}
        </p>
      </div>
      <div className="col-start-2 lg:col-start-auto lg:text-right">
        <p className="text-[13px] text-niebla">Cuesta unos</p>
        <p className="num font-display text-[20px] font-semibold tracking-[-0.02em] text-tinta">{money(cost)}</p>
      </div>
      <div className="col-start-2 lg:col-start-auto">
        <p className="text-[13px] text-niebla">Libre en {lower(rubro)}</p>
        <p className="flex flex-wrap items-center gap-x-1.5 text-[15px] text-tinta">
          <span className="num">{money(item.before.free)}</span>
          {moved ? (
            <>
              <ArrowRight className="size-3.5 text-niebla" aria-label="pasa a" />
              <span className="num font-semibold">{money(item.after.free)}</span>
            </>
          ) : null}
        </p>
      </div>
      <div className="col-start-2 lg:col-start-auto lg:text-right">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={item.after.fits ? (item.before.fits ? "cabe" : "ya") : "no"}
            className="inline-block"
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: easeSalida }}
          >
            {item.after.fits ? (
              <span className={`${chip(item.before.fits ? "neutral" : "ok")} bg-white!`}>{item.before.fits ? "Cabe" : "Ya cabe"}</span>
            ) : (
              <span className={`${chip("alerta")} bg-white!`}>No cabe</span>
            )}
          </motion.span>
        </AnimatePresence>
      </div>
      {reparto ? (
        <div className="col-start-2 lg:col-[2/-1]">
          <button type="button" onClick={() => onAjustar(reparto)} className={button({ variant: "primary", size: "sm" })}>
            Darle a {lower(rubro)} lo que necesita: {reparto[rubro]} %
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </button>
        </div>
      ) : null}
    </li>
  );
}

/** La sugerencia de la emergencia anterior frente al reparto que estás armando, rubro por rubro. */
function Sugerencia({ sugerencia, draft }: { sugerencia: Pcts; draft: Pcts }) {
  const max = Math.max(...RUBRO_IDS.flatMap((id) => [sugerencia[id], draft[id]]), 1);
  return (
    <ul className={rows}>
      {RUBRO_IDS.map((id) => {
        const diff = draft[id] - sugerencia[id];
        return (
          <li key={id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8 gap-y-3 py-5 md:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_7rem_7rem_9rem] md:px-3">
            <span className="flex items-center gap-4">
              <RubroTile rubro={id} className="size-10" />
              <span className="text-[16px] font-semibold text-tinta">{RUBRO_NAMES[id]}</span>
            </span>
            <span className="col-span-2 space-y-1.5 md:col-span-1" aria-hidden>
              <span className="block h-2 rounded-full bg-humo/70 transition-[width] duration-500" style={{ width: `${(sugerencia[id] / max) * 100}%` }} />
              <span className="block h-2 rounded-full bg-tinta transition-[width] duration-500" style={{ width: `${(draft[id] / max) * 100}%` }} />
            </span>
            <span className="md:text-right">
              <span className="block text-[13px] text-niebla">Sugerido</span>
              <span className="num text-[18px] font-semibold text-niebla">{sugerencia[id]}&nbsp;%</span>
            </span>
            <span className="md:text-right">
              <span className="block text-[13px] text-niebla">Tu reparto</span>
              <span className="num text-[18px] font-semibold text-tinta">{draft[id]}&nbsp;%</span>
            </span>
            <span className="text-[14.5px] text-tinta md:text-right">{diff === 0 ? "Igual" : `${puntos(Math.abs(diff))} ${diff > 0 ? "más" : "menos"}`}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** La regla del tiempo: el tope de un proveedor según el día en que se inscribió. Solo lectura, en un capítulo oscuro. */
function ReglaDelTiempo({ view, roomForBar = false }: { view: Vista; roomForBar?: boolean }) {
  const day = view.day;
  const span = Math.max(day + 25, 130);
  const current = bandaDe(day);
  const closed = view.emergencia.status === "cerrada";
  const bands = BANDS.map((band, index) => {
    const from = index ? BANDS[index - 1].to : 0;
    return { ...band, from, width: ((Math.min(band.to, span) - from) / span) * 100 };
  });
  return (
    <Capitulo
      id="regla"
      tono="noche"
      title="La regla del tiempo para proveedores"
      lead="El tope de un proveedor depende del día en que se inscribió: entre más tarde llega a la emergencia, menos puede recibir. Así nadie arma una empresa para aprovechar el desastre."
      last
      className={roomForBar ? "pb-52 lg:pb-60" : ""}
    >
      <div className="relative pt-14">
        <div className="absolute top-0 flex -translate-x-1/2 flex-col items-center" style={{ left: `${(Math.min(day, span) / span) * 100}%` }}>
          <span className="rounded-full bg-white px-3 py-1 text-[13px] font-semibold whitespace-nowrap text-tinta">
            {closed ? `Cerró el día ${number(day)}` : `Hoy, día ${number(day)}`}
          </span>
          <span className="h-6 w-0.5 bg-white" aria-hidden />
        </div>
        <ol className="flex gap-1">
          {bands.map((band, index) => (
            <li
              key={band.label}
              style={{ width: `${band.width}%` }}
              className={`flex min-h-32 min-w-0 flex-col justify-end rounded-[18px] p-5 ${index === current ? "bg-white text-tinta" : "bg-white/[0.07] text-white"}`}
            >
              <span className={`text-[14px] ${index === current ? "text-niebla" : "text-white/55"}`}>{band.label}</span>
              <span className="mt-1 num font-display text-[clamp(1.1rem,1.8vw,1.55rem)] leading-tight font-semibold tracking-[-0.02em]">Tope de {money(band.cap)}</span>
            </li>
          ))}
        </ol>
      </div>
      <p className="mt-8 max-w-[50rem] text-[17px] leading-relaxed text-white/80">
        {closed
          ? `Quien se inscribió después del día 90 quedó con un tope de ${money(BANDS[BANDS.length - 1].cap)}.`
          : `Quien se inscriba hoy queda con un tope de ${money(BANDS[current].cap)}.`}{" "}
        Una empresa creada después del desastre queda con {money(NEW_COMPANY_CAP)} y la revisa una persona antes de que reciba un peso.
      </p>
    </Capitulo>
  );
}

/* ---------- Emergencia cerrada ---------- */

function PlanCerrado() {
  const { emergencia, view } = usePanel();
  const sim = simular(view);
  const scale = Math.max(...sim.map((row) => Math.max(row.before.tope, row.assigned))) * 1.08;
  return (
    <div>
      <PageIntro
        title="Cómo se repartió la plata entre rubros"
        lead={`La emergencia se cerró con ${money(view.totales.comprometido)} comprometidos. Lo que asignó en cada rubro es la sugerencia para la próxima emergencia parecida.`}
      />
      <SoloLectura end={emergencia.end} />
      <div className="h-16" />
      <Capitulo id="reparto" tono="blanco" title="El reparto al cierre" lead="El porcentaje que tenía cada rubro, su tope y lo que asignó.">
        <RepartoVivo draft={view.pcts} total={sumPcts(view.pcts)} />
        <ul className={`${rows} mt-12`}>
          {sim.map((row) => (
            <RubroFila
              key={row.id}
              row={row}
              scale={scale}
              control={
                <div className="w-full lg:w-[16rem]">
                  <p className="num font-display text-[32px] leading-none font-semibold tracking-[-0.035em] text-tinta">
                    {row.pct}
                    <span className="text-[17px] tracking-normal"> %</span>
                  </p>
                  <p className="mt-2 text-[13.5px] text-niebla">Fue el {view.calificacion.reparto[row.id]} % de lo asignado</p>
                </div>
              }
            />
          ))}
        </ul>
      </Capitulo>
      <ReglaDelTiempo view={view} />
    </div>
  );
}
