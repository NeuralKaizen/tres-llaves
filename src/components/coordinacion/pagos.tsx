"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Empty, PageIntro } from "@/components/base/seccion";
import { PagoFila, PagoFilaHead, pagoDate } from "@/components/emergencia/pago-fila";
import { usePanel } from "@/components/shell/panel-shell";
import { estadoOf, porDecidir, type Estado } from "@/lib/coordinacion";
import { money, number, percent, RUBRO_IDS, RUBRO_NAMES, type RubroId } from "@/lib/llaves";
import { button, dot, pill, rows, type Tone } from "@/lib/ui";

import { Mesa } from "./decidir";
import { Capitulo, SoloLectura, useAvisos } from "./partes";

const ESTADOS: { id: Estado; label: string; tone: Tone; bar: string; title: (n: number) => string }[] = [
  { id: "pagada", label: "Girados", tone: "ok", bar: "bg-bosque-700", title: (n) => (n === 1 ? "1 pago girado" : `${number(n)} pagos girados`) },
  { id: "espera", label: "En espera", tone: "espera", bar: "bg-maiz-400", title: (n) => (n === 1 ? "1 pago en espera" : `${number(n)} pagos en espera`) },
  { id: "frenada", label: "Frenados", tone: "alerta", bar: "bg-alerta", title: (n) => (n === 1 ? "1 pago frenado" : `${number(n)} pagos frenados`) },
  { id: "rechazada", label: "Rechazados", tone: "neutral", bar: "bg-humo", title: (n) => (n === 1 ? "1 pago rechazado" : `${number(n)} pagos rechazados`) },
];

const isEstado = (value: string | null): value is Estado => ESTADOS.some((item) => item.id === value);
const isRubro = (value: string | null): value is RubroId => RUBRO_IDS.some((id) => id === value);

/**
 * Todos los pagos de la emergencia. Arriba, la plata por estado en una sola barra que también filtra; los frenados
 * se deciden en la misma mesa que en Hoy; abajo, la lista.
 */
export function CoordinacionPagos() {
  const { account, emergencia, view } = usePanel();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const avisos = useAvisos();
  const closed = emergencia.status === "cerrada";

  const rawEstado = params.get("estado");
  const rawRubro = params.get("rubro");
  const estado = isEstado(rawEstado) ? rawEstado : null;
  const rubro = isRubro(rawRubro) ? rawRubro : null;

  const setFilter = (key: "estado" | "rubro", value: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const byRubro = view.pagos.filter((pago) => !rubro || pago.asignacion.rubro === rubro);
  const shown = byRubro.filter((pago) => !estado || estadoOf(pago) === estado).sort((a, b) => (pagoDate(b) ?? "").localeCompare(pagoDate(a) ?? ""));
  const frenados = closed ? [] : porDecidir(view).filter((pago) => !rubro || pago.asignacion.rubro === rubro);
  const showMesa = !closed && (estado === null || estado === "frenada") && (frenados.length > 0 || avisos.items.length > 0);
  const amount = shown.reduce((sum, pago) => sum + pago.entrega.amount, 0);
  const totals = ESTADOS.map((item) => {
    const mine = byRubro.filter((pago) => estadoOf(pago) === item.id);
    return { ...item, count: mine.length, amount: mine.reduce((sum, pago) => sum + pago.entrega.amount, 0) };
  });
  const whole = Math.max(
    totals.reduce((sum, item) => sum + item.amount, 0),
    1,
  );
  const title = ESTADOS.find((item) => item.id === estado)?.title(shown.length) ?? `Los ${number(shown.length)} pagos`;

  return (
    <div>
      <PageIntro
        title="Cada pago y en qué va"
        lead={`${number(view.pagos.length)} pagos y ${money(view.totales.asignado)} asignados. Cada uno sale cuando giran sus tres llaves; ${
          closed ? "los que se frenaron los decidió una persona." : "los frenados los decides aquí mismo."
        }`}
      />
      {closed ? <SoloLectura end={emergencia.end} /> : null}

      <Capitulo
        id="estados"
        tono="blanco"
        title={rubro ? `En qué va la plata de ${RUBRO_NAMES[rubro].toLowerCase()}` : "En qué va la plata"}
        lead="Toca un estado de la barra para ver solo esos pagos."
      >
        <div className="flex h-16 w-full gap-0.5 overflow-hidden rounded-[18px] bg-piedra" role="group" aria-label="Filtrar por estado">
          {totals.map((item) =>
            item.amount > 0 ? (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter("estado", estado === item.id ? null : item.id)}
                aria-pressed={estado === item.id}
                aria-label={`${item.label}: ${money(item.amount)}`}
                className={`h-full transition-[opacity,width] duration-500 ${item.bar} ${estado && estado !== item.id ? "opacity-25 hover:opacity-50" : "hover:opacity-90"}`}
                style={{ width: `${(item.amount / whole) * 100}%` }}
              />
            ) : null,
          )}
        </div>
        <div className="mt-6 grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">
          {totals.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter("estado", estado === item.id ? null : item.id)}
              aria-pressed={estado === item.id}
              disabled={item.count === 0 && estado !== item.id}
              className={`-m-3 rounded-[16px] p-3 text-left disabled:cursor-default disabled:hover:bg-transparent transition-[background-color,opacity] ${estado === item.id ? "bg-piedra" : "hover:bg-papel"} ${
                estado && estado !== item.id ? "opacity-50" : ""
              }`}
            >
              <span className="flex items-center gap-2 text-[14px] font-medium text-niebla">
                <span className={`size-2.5 rounded-full ${dot[item.tone]}`} aria-hidden />
                {item.label}
                <span className="num">{number(item.count)}</span>
              </span>
              <span className="mt-1.5 flex items-baseline gap-2">
                <span className="num font-display text-[28px] font-semibold tracking-[-0.03em] text-tinta">{money(item.amount)}</span>
                <span className="num text-[14px] text-niebla">{percent(item.amount, whole)}&nbsp;%</span>
              </span>
            </button>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap items-center gap-2 border-t border-linea pt-8" role="group" aria-label="Filtrar por rubro">
          <span className="mr-2 text-[14px] font-medium text-niebla">Rubro</span>
          <button type="button" aria-pressed={rubro === null} onClick={() => setFilter("rubro", null)} className={pill(rubro === null)}>
            Todos
          </button>
          {RUBRO_IDS.map((id) => (
            <button key={id} type="button" aria-pressed={rubro === id} onClick={() => setFilter("rubro", id)} className={pill(rubro === id)}>
              {RUBRO_NAMES[id]}
            </button>
          ))}
          {estado ? (
            <button type="button" onClick={() => setFilter("estado", null)} className={`${button({ variant: "ghost", size: "sm" })} ml-auto`}>
              Ver todos los estados
            </button>
          ) : null}
        </div>
      </Capitulo>

      {showMesa ? (
        <Capitulo
          id="frenados"
          tono="noche"
          title="Esperan tu decisión"
          lead="Una regla los frenó antes de salir. Libéralos o recházalos con una nota corta: queda en la bitácora."
        >
          <Mesa pagos={frenados} who={account.name} avisos={avisos.items} onDone={avisos.add} onClose={avisos.close} />
        </Capitulo>
      ) : null}

      <Capitulo
        id="lista"
        tono="papel"
        title={title}
        lead={
          shown.length
            ? `Suman ${money(amount)}${rubro ? ` en ${RUBRO_NAMES[rubro].toLowerCase()}` : ""}. Cada fila lleva al viaje completo del pago, el mismo que ve el público.`
            : undefined
        }
        last
      >
        {shown.length ? (
          <>
            <PagoFilaHead />
            <ul className={rows}>
              {shown.map((pago) => (
                <PagoFila key={pago.entrega.id} pago={pago} showBuyer />
              ))}
            </ul>
          </>
        ) : (
          <Empty
            title="Ningún pago con estos filtros"
            action={
              <button type="button" onClick={() => router.replace(pathname, { scroll: false })} className={button({ variant: "secondary", size: "sm" })}>
                Ver todos los pagos
              </button>
            }
          >
            Cambia el estado o el rubro para ver otros pagos.
          </Empty>
        )}
      </Capitulo>
    </div>
  );
}
