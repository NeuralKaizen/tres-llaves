"use client";

import { Megaphone } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { Cifra } from "@/components/base/cifra";
import { Empty, PageIntro } from "@/components/base/seccion";
import { CountUp } from "@/components/motion/reveal";
import { RUBRO_ICONS } from "@/components/rubro-icon";
import { usePanel } from "@/components/shell/panel-shell";
import { bolsaDe, itemSugerido, nuevaConvocatoriaId, pendientes, precioSugerido, queHacer, revisarPublicacion, rubroOf } from "@/lib/compras";
import { HOY } from "@/lib/datos";
import { addConvocatoria } from "@/lib/demo";
import { addDays, dateLong, dateShort, money, number, percent, pesos, RUBRO_IDS, type Check, type KeyState, type RubroId } from "@/lib/llaves";
import { worst } from "@/lib/revisiones";
import { button, field, fieldLabel, label, pill } from "@/lib/ui";
import type { NecesidadVista } from "@/lib/vista";

import { Capitulo, Franja, LinkButton, LlaveSlot, SoloLectura } from "./partes";

const DIAS = [3, 5, 7, 10, 15];

/** Publicar una convocatoria: elegir lo que falta, decir cuánto y a qué precio, y ver girar las revisiones antes de publicar. */
export function Comprar() {
  const { account, view, emergencia } = usePanel();
  const params = useSearchParams();
  const actor = account.actor ?? "";
  const bolsa = bolsaDe(view, actor);
  const closed = emergencia.status === "cerrada";

  const pending = pendientes(view);
  const [rubro, setRubro] = useState<RubroId | "todos">("todos");
  const [showCovered, setShowCovered] = useState(false);
  const [picked, setPicked] = useState<string | null>(params.get("necesidad"));

  const visible = view.necesidades.filter((necesidad) => (showCovered || necesidad.pending > 0) && (rubro === "todos" || necesidad.rubro === rubro));
  const coveredCount = view.necesidades.length - pending.length;
  // Sin elección, la primera que se puede comprar: la de un rubro que todavía tiene cupo.
  const selected =
    view.necesidades.find((necesidad) => necesidad.id === picked) ??
    pending.find((necesidad) => (rubro === "todos" || necesidad.rubro === rubro) && !rubroOf(view, necesidad.rubro)?.blocked) ??
    pending[0];
  const rubrosWithNeeds = RUBRO_IDS.filter((id) => pending.some((necesidad) => necesidad.rubro === id));

  const pick = (id: string) => {
    setPicked(id);
    // Lleva al formulario, que queda debajo de la lista.
    requestAnimationFrame(() => document.getElementById("formulario")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  if (account.firma) {
    return (
      <>
        <PageIntro title="Publica lo que vas a comprar" lead="Esta cuenta firma el cupo y no compra: quien asigna y quien aprueba son dos personas distintas." />
        <div className="py-16">
          <Empty title="El ordenador del gasto no publica ni asigna" action={<LinkButton href="/compras">Ver lo que espera tu firma</LinkButton>}>
            Para publicar una convocatoria entra con la cuenta de compras de la misma entidad.
          </Empty>
        </div>
      </>
    );
  }
  if (closed) {
    return (
      <>
        <PageIntro title="Publica lo que vas a comprar" lead="En una emergencia cerrada ya no se compra: solo se revisa lo que pasó." />
        <SoloLectura />
        <div className="py-16">
          <Empty title="Esta emergencia ya no recibe convocatorias" action={<LinkButton href="/compras/aporte">Ver en qué se fue tu aporte</LinkButton>}>
            Cambia de emergencia en la barra de arriba para comprar en una que siga activa.
          </Empty>
        </div>
      </>
    );
  }

  return (
    <>
      <PageIntro
        title="Publica lo que vas a comprar"
        lead="Elige algo que falte en el territorio. Mientras escribes, tres revisiones dicen si se puede: que nadie más lo esté comprando, que el rubro tenga cupo y que tu saldo alcance."
        aside={
          <div className="lg:w-[20rem]">
            <Cifra
              label="Tu saldo para comprar"
              value={bolsa.balance}
              note={bolsa.enConvocatoria > 0 ? `${money(bolsa.enConvocatoria)} ya están en tus convocatorias abiertas` : undefined}
            />
          </div>
        }
      />

      {/* Lo que falta, municipio por municipio */}
      <Capitulo
        tone="piedra"
        id="falta"
        title="Lo que falta, municipio por municipio"
        lead="Lo que pidieron las alcaldías en su evaluación de daños y nadie está comprando todavía. Elige una."
        action={
          coveredCount > 0 ? (
            <button type="button" className={button({ variant: "secondary", size: "sm" })} aria-pressed={showCovered} onClick={() => setShowCovered((value) => !value)}>
              {showCovered ? "Ocultar las cubiertas" : `Ver también las ${coveredCount} cubiertas`}
            </button>
          ) : undefined
        }
      >
        <div className="mb-10 flex flex-wrap gap-2" role="group" aria-label="Filtrar por rubro">
          <button type="button" className={pill(rubro === "todos")} aria-pressed={rubro === "todos"} onClick={() => setRubro("todos")}>
            Todos los rubros
          </button>
          {rubrosWithNeeds.map((id) => (
            <button key={id} type="button" className={pill(rubro === id)} aria-pressed={rubro === id} onClick={() => setRubro(id)}>
              {rubroOf(view, id)?.name}
            </button>
          ))}
        </div>
        <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]">
          {emergencia.municipios.map((municipio) => {
            const mine = visible.filter((necesidad) => necesidad.municipio === municipio.id);
            return (
              <div key={municipio.id} className="min-w-0">
                <div className="border-b border-tinta/15 pb-3">
                  <h3 className="font-display text-[20px] leading-tight font-semibold tracking-[-0.02em] text-tinta">{municipio.name}</h3>
                  <p className="mt-0.5 text-[13px] text-niebla">{number(municipio.families)} familias damnificadas</p>
                </div>
                {mine.length ? (
                  <ul className="mt-2 space-y-1">
                    {mine.map((necesidad) => (
                      <Opcion key={necesidad.id} necesidad={necesidad} active={necesidad.id === selected?.id} onPick={() => pick(necesidad.id)} />
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 text-[14px] leading-snug text-niebla">{rubro === "todos" ? "Todo lo que pidió ya tiene quien lo compre." : "Nada pendiente en este rubro."}</p>
                )}
              </div>
            );
          })}
        </div>
      </Capitulo>

      {/* El formulario y la revisión en vivo */}
      {selected ? (
        <Franja tone="papel" id="formulario" className="scroll-mt-16 py-16 lg:py-24">
          <Formulario key={selected.id} necesidad={selected} balance={bolsa.balance} />
        </Franja>
      ) : (
        <div className="py-16">
          <Empty title="Todo lo que pidió el territorio ya tiene quien lo compre" action={<LinkButton href="/compras/convocatorias">Ver tus convocatorias</LinkButton>}>
            Cuando una alcaldía reporte algo nuevo, aparecerá aquí.
          </Empty>
        </div>
      )}
    </>
  );
}

/** Una necesidad que se puede elegir. */
function Opcion({ necesidad, active, onPick }: { necesidad: NecesidadVista; active: boolean; onPick: () => void }) {
  const { view } = usePanel();
  const Icon = RUBRO_ICONS[necesidad.rubro];
  const rubro = rubroOf(view, necesidad.rubro);
  const done = necesidad.pending === 0;
  return (
    <li>
      <button
        type="button"
        aria-pressed={active}
        onClick={onPick}
        className={`-mx-3 flex w-[calc(100%+1.5rem)] items-start gap-3 rounded-[18px] px-3 py-3 text-left transition-[background-color,box-shadow] duration-300 ${
          active ? "bg-white shadow-[0_0_0_1.5px_var(--color-tinta)]" : "hover:bg-white/70"
        } ${done && !active ? "opacity-60" : ""}`}
      >
        <span className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl transition-colors ${active ? "bg-tinta text-white" : "bg-white text-tinta"}`} aria-hidden>
          <Icon className="size-[17px]" strokeWidth={1.8} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-tinta">{rubro?.name}</span>
          <span className="block text-[14px] text-tinta">
            {done ? (
              <span className="text-niebla">Cubierta</span>
            ) : (
              <>
                <span className="num font-semibold">{number(necesidad.pending)}</span> sin cubrir
              </>
            )}
          </span>
          <span className="block text-[12.5px] leading-snug text-niebla">
            de {number(necesidad.qty)} {necesidad.unit}
          </span>
          <span className={`mt-1 block text-[12.5px] ${rubro?.blocked ? "font-medium text-alerta" : "text-niebla"}`}>
            {rubro?.blocked ? "El rubro no tiene cupo" : `${money(rubro?.free ?? 0)} libres en el rubro`}
          </span>
        </span>
      </button>
    </li>
  );
}

/** El nombre de cada revisión según cómo salió: así se lee de un vistazo en el panel oscuro. */
function gateTitle(check: Check, rubroName: string): string {
  const ok = check.state === "girada";
  if (check.source === "Necesidades del territorio") return ok ? "Nadie más lo está comprando" : "Sería gasto duplicado";
  if (check.source === "Cupo dinámico") return ok ? `Hay cupo en ${rubroName.toLowerCase()}` : `${rubroName} no tiene cupo para esto`;
  if (check.source === "Aportes") return ok ? "Tu saldo alcanza" : "Tu saldo no alcanza";
  return check.text;
}

const GATES_EMPTY: { title: string; state: KeyState }[] = [
  { title: "Que nadie más lo esté comprando", state: "espera" },
  { title: "Que el rubro tenga cupo", state: "espera" },
  { title: "Que tu saldo alcance", state: "espera" },
];

/** Qué compras, cuánto, a qué precio y por cuántos días; al lado, las tres revisiones girando en vivo. */
function Formulario({ necesidad, balance }: { necesidad: NecesidadVista; balance: number }) {
  const { account, view } = usePanel();
  const router = useRouter();
  const suggested = precioSugerido(view, necesidad.rubro, necesidad.unit);
  const rubro = rubroOf(view, necesidad.rubro);
  const [item, setItem] = useState(() => itemSugerido(view, necesidad.rubro, necesidad.unit));
  const [qtyText, setQtyText] = useState(String(Math.max(necesidad.pending, 0)));
  const [priceText, setPriceText] = useState(suggested.price ? String(suggested.price) : "");
  const [days, setDays] = useState(7);
  const [sending, setSending] = useState(false);

  const qty = Math.floor(Number(qtyText) || 0);
  const refPrice = Math.round(Number(priceText) || 0);
  const estimate = (qty * refPrice) / 1e6;
  const missing = !item.trim() ? "Escribe qué vas a comprar." : qty < 1 ? "Escribe cuántas unidades vas a comprar." : refPrice < 1 ? "Escribe el precio de referencia por unidad." : null;
  const checks = missing ? [] : revisarPublicacion(view, necesidad, qty, refPrice, balance);
  const stop = checks.find((check) => check.state === "frenada");
  const can = !missing && worst(checks) === "girada" && !sending;
  const closes = addDays(HOY, days);
  const covered = Math.min(necesidad.covered, necesidad.qty);
  const open = Math.min(necesidad.open, necesidad.qty - covered);
  const gates = missing
    ? GATES_EMPTY.map((gate) => ({ ...gate, text: missing }))
    : checks.map((check) => ({ title: gateTitle(check, rubro?.name ?? "El rubro"), state: check.state, text: check.text }));

  const publish = () => {
    if (!can) return;
    setSending(true);
    const id = nuevaConvocatoriaId(necesidad.id);
    addConvocatoria(
      {
        id,
        emergencia: view.emergencia.id,
        necesidad: necesidad.id,
        buyer: account.actor ?? "",
        item: item.trim(),
        unit: necesidad.unit,
        qty,
        refPrice,
        opened: HOY,
        closes,
        status: "abierta",
      },
      account.name,
      `Publicó la convocatoria de ${number(qty)} ${necesidad.unit} para ${necesidad.municipioName}: costaría unos ${money(estimate)}`,
    );
    router.push(`/compras/convocatorias?convocatoria=${id}&publicada=1`);
  };

  return (
    <form
      noValidate
      className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_26rem] lg:items-start lg:gap-16"
      onSubmit={(event) => {
        event.preventDefault();
        publish();
      }}
    >
      {/* Lo que escribe quien compra */}
      <div className="min-w-0">
        <p className={label}>Vas a comprar para</p>
        <h2 className="mt-2 font-display text-[clamp(2rem,3vw,2.8rem)] leading-[1.02] font-semibold tracking-[-0.035em] text-tinta">
          {rubro?.name} en {necesidad.municipioName}
        </h2>
        <div className="mt-6 flex h-3 w-full overflow-hidden rounded-full bg-piedra" aria-hidden>
          <span className="h-full bg-tinta" style={{ width: `${(covered / necesidad.qty) * 100}%` }} />
          <span className="h-full bg-[repeating-linear-gradient(135deg,var(--color-humo)_0_4px,transparent_4px_8px)]" style={{ width: `${(open / necesidad.qty) * 100}%` }} />
        </div>
        <p className="mt-3 text-[15px] leading-snug text-niebla">
          {percent(covered, necesidad.qty)} % asignado.{" "}
          {necesidad.pending > 0
            ? `Faltan ${number(necesidad.pending)} de ${number(necesidad.qty)} ${necesidad.unit}`
            : `Los ${number(necesidad.qty)} ${necesidad.unit} ya tienen quien los compre`}
          {open > 0 ? `; ${number(open)} están en convocatoria` : ""}. {necesidad.source}, {dateShort(necesidad.date)}.
        </p>

        <div className="mt-10 grid gap-x-6 gap-y-7 border-t border-linea pt-9 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="item" className={fieldLabel}>
              Qué compras
            </label>
            <input id="item" className={field} value={item} onChange={(event) => setItem(event.target.value)} autoComplete="off" />
          </div>
          <div>
            <label htmlFor="qty" className={fieldLabel}>
              Cantidad
            </label>
            <input
              id="qty"
              className={`${field} num`}
              inputMode="numeric"
              type="number"
              min={1}
              value={qtyText}
              aria-invalid={stop?.source === "Necesidades del territorio"}
              aria-describedby="qty-ayuda"
              onChange={(event) => setQtyText(event.target.value)}
            />
            <p id="qty-ayuda" className="mt-2 text-[13.5px] text-niebla">
              {necesidad.pending > 0 ? `Máximo ${number(necesidad.pending)}: lo que falta` : "No falta nada"}
            </p>
          </div>
          <div>
            <label htmlFor="precio" className={fieldLabel}>
              Precio de referencia por unidad
            </label>
            <input
              id="precio"
              className={`${field} num`}
              inputMode="numeric"
              type="number"
              min={1}
              value={priceText}
              aria-describedby="precio-ayuda"
              onChange={(event) => setPriceText(event.target.value)}
            />
            <p id="precio-ayuda" className="mt-2 text-[13.5px] leading-snug text-niebla">
              {suggested.where === "base"
                ? `${pesos(suggested.price)} es la mediana de la base de precios, de ${suggested.n === 1 ? "1 observación" : `${suggested.n} observaciones`}. Las ofertas se comparan contra ella`
                : suggested.n > 0
                ? `${pesos(suggested.price)} es la mediana de ${suggested.n === 1 ? "1 compra" : `${suggested.n} compras`} ${suggested.where === "esta" ? "en esta emergencia" : "en otras emergencias"}`
                : "En pesos. Las ofertas se comparan contra este precio"}
            </p>
          </div>
          <fieldset className="sm:col-span-2">
            <legend className={fieldLabel}>Días para recibir ofertas</legend>
            <div className="flex flex-wrap items-center gap-2">
              {DIAS.map((value) => (
                <button key={value} type="button" aria-pressed={days === value} className={`${pill(days === value)} num min-w-12 justify-center`} onClick={() => setDays(value)}>
                  {value}
                </button>
              ))}
              <span className="ml-3 text-[14px] text-niebla">Cierra el {dateLong(closes)}</span>
            </div>
          </fieldset>
        </div>
      </div>

      {/* La revisión en vivo: tres llaves que giran mientras escribes */}
      <aside aria-label="Revisión antes de publicar" className="rounded-[30px] bg-noche p-8 text-white lg:sticky lg:top-[150px] lg:p-9">
        <p className="text-[14px] font-medium text-white/60">Costaría unos</p>
        <p className="num mt-2 font-display text-[52px] leading-none font-semibold tracking-[-0.045em]">
          <CountUp value={estimate} format={money} from={estimate} duration={0.6} />
        </p>
        <p className="num mt-2 text-[13.5px] text-white/50">
          {number(qty)} por {pesos(refPrice)}
        </p>

        <ul className="mt-8 space-y-5 border-t border-white/15 pt-7" aria-live="polite">
          {gates.map((gate, index) => (
            <li key={index} className="flex items-start gap-4">
              <LlaveSlot state={gate.state} size="md" dark />
              <span className="min-w-0 pt-0.5">
                <span className={`block text-[15.5px] font-semibold ${gate.state === "frenada" ? "text-[#ffb4aa]" : "text-white"}`}>{gate.title}</span>
                <span className="mt-0.5 block text-[13.5px] leading-snug text-white/60">{gate.text}</span>
              </span>
            </li>
          ))}
        </ul>

        <button type="submit" disabled={!can} className={`${button({ variant: "light", size: "lg" })} mt-9 w-full`}>
          <Megaphone className="size-5" aria-hidden />
          Publicar convocatoria
        </button>
        {stop ? (
          <p className="mt-4 text-[14px] leading-snug text-[#ffb4aa]" role="status">
            No se puede publicar así. {queHacer(stop, necesidad)}
          </p>
        ) : (
          <p className="mt-4 text-[13.5px] leading-snug text-white/55">Al publicarla aparece en la página pública de convocatorias y los proveedores pueden postularse.</p>
        )}
      </aside>
    </form>
  );
}
