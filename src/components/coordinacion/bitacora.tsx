"use client";

import { Search, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useId, useMemo, useState } from "react";

import { Empty, PageIntro } from "@/components/base/seccion";
import { usePanel } from "@/components/shell/panel-shell";
import { dayKey, hora, nbsp, plain } from "@/lib/coordinacion";
import { HOY } from "@/lib/datos";
import { dateShort, number } from "@/lib/llaves";
import { encadenar, verificar } from "@/lib/motor/cadena";
import { easeSalida } from "@/lib/motion";
import { button, dot, field, pill } from "@/lib/ui";

import { Capitulo, LogDot } from "./partes";

const year = (key: string) => key.slice(0, 4);

/**
 * La bitácora completa como una línea de tiempo: la más reciente arriba, agrupada por día. El día se queda fijo a la
 * izquierda mientras bajas por sus líneas. Arriba, el buscador y el filtro por quién. Cada línea lleva una huella
 * SHA-256 que depende de la anterior: si alguien cambia una línea vieja, la cadena se rompe ahí y se nota.
 */
export function CoordinacionBitacora() {
  const { view } = usePanel();
  const reduce = useReducedMotion();
  const searchId = useId();
  const [who, setWho] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const counts = new Map<string, number>();
  for (const entry of view.log) counts.set(entry.who, (counts.get(entry.who) ?? 0) + 1);
  const whos = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  // Si cambias de emergencia y ese actor no está en esta, el filtro se cae solo.
  const active = who && counts.has(who) ? who : null;

  // La cadena se arma con todas las líneas, de la más antigua a la más reciente, y se vuelve a calcular para comprobarla.
  const cadena = useMemo(() => encadenar(view.log), [view.log]);
  const integridad = useMemo(() => verificar(cadena), [cadena]);

  const needle = plain(query.trim());
  const shown = cadena.filter(({ registro: entry }) => (!active || entry.who === active) && (!needle || plain(`${entry.who} ${entry.what}`).includes(needle)));
  const days: { key: string; entries: typeof shown }[] = [];
  for (const entry of shown) {
    const key = dayKey(entry.registro.at);
    const last = days.at(-1);
    if (last?.key === key) last.entries.push(entry);
    else days.push({ key, entries: [entry] });
  }
  const filtered = active !== null || needle !== "";
  const clear = () => {
    setQuery("");
    setWho(null);
  };

  return (
    <div>
      <PageIntro
        title="Todo lo que pasó, en orden"
        lead="Cada acción de cada actor deja una línea: quién la hizo, qué hizo y cuándo. Aquí están las de esta emergencia, la más reciente arriba."
      />

      <Capitulo id="buscar" tono="piedra" title="Busca una línea" lead="Por folio, factura, municipio o actor. O mira solo lo que hizo uno de ellos." compact>
        <div className="space-y-5">
          <div className="relative max-w-[36rem]">
            <label htmlFor={searchId} className="sr-only">
              Buscar en la bitácora
            </label>
            <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-niebla" aria-hidden />
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Busca un folio, una factura, un municipio o un actor"
              className={`${field} bg-white pr-12 pl-11`}
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-niebla hover:bg-piedra hover:text-tinta"
                aria-label="Borrar la búsqueda"
              >
                <X className="size-4" aria-hidden />
              </button>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por quién">
            <button type="button" aria-pressed={active === null} onClick={() => setWho(null)} className={pill(active === null)}>
              Todos <span className="num opacity-60">{number(view.log.length)}</span>
            </button>
            {whos.map(([name, n]) => (
              <button key={name} type="button" aria-pressed={active === name} onClick={() => setWho(active === name ? null : name)} className={pill(active === name)}>
                {name} <span className="num opacity-60">{number(n)}</span>
              </button>
            ))}
          </div>
        </div>
      </Capitulo>

      <Capitulo
        id="linea"
        tono="blanco"
        title={filtered ? `${number(shown.length)} de ${number(view.log.length)} líneas` : `${number(view.log.length)} líneas en ${number(days.length)} días`}
        lead={
          <span className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[15px]">
            <span className="flex items-center gap-2">
              <span className={`size-2.5 rounded-full ${dot.ok}`} aria-hidden />
              Giró una llave o un pago
            </span>
            <span className="flex items-center gap-2">
              <span className={`size-2.5 rounded-full ${dot.alerta}`} aria-hidden />
              Una regla frenó algo
            </span>
            <span className="flex items-center gap-2">
              <span className={`size-2.5 rounded-full ${dot.neutral}`} aria-hidden />
              Todo lo demás
            </span>
            <span className={`basis-full ${integridad.ok ? "text-niebla" : "font-medium text-alerta"}`}>
              {integridad.ok ? (
                <>
                  Cadena íntegra: cada línea lleva una huella que depende de la anterior, y las {number(integridad.n)} cuadran. La última es{" "}
                  <span className="num font-mono text-[13px] text-tinta">{integridad.ultima.slice(0, 16)}</span>
                </>
              ) : (
                `La cadena se rompe en la línea ${number(integridad.rompe)}: alguien cambió un registro después de escrito`
              )}
            </span>
          </span>
        }
        last
      >
        <motion.div
          key={`${active ?? ""}|${needle}`}
          initial={reduce ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: easeSalida }}
        >
          {days.length ? (
            <div className="border-t border-linea pt-10">
              {days.map((day, dayIndex) => (
                <section key={day.key} aria-labelledby={`dia-${day.key}`} className="grid gap-x-10 lg:grid-cols-[12rem_minmax(0,1fr)]">
                  <div className="pb-3 lg:sticky lg:top-40 lg:self-start lg:pb-0 lg:text-right">
                    <h2 id={`dia-${day.key}`} className="font-display text-[clamp(1.3rem,1.7vw,1.55rem)] leading-tight font-semibold tracking-[-0.025em] text-tinta">
                      {day.key === HOY ? "Hoy" : dateShort(day.key)}
                    </h2>
                    <p className="mt-0.5 text-[13.5px] text-niebla">
                      {day.key === HOY ? `${dateShort(day.key)}, ` : ""}
                      {dayIndex === 0 || year(days[dayIndex - 1].key) !== year(day.key) ? `${year(day.key)}, ` : ""}
                      {day.entries.length === 1 ? "1 línea" : `${number(day.entries.length)} líneas`}
                    </p>
                  </div>
                  <ol className={`relative ml-[7px] border-l border-linea pl-8 ${dayIndex === days.length - 1 ? "pb-2" : "pb-12"}`}>
                    {day.entries.map(({ registro: entry, n, hash }) => (
                      <li key={n} className="relative grid gap-x-8 gap-y-1 pb-6 last:pb-0 md:grid-cols-[5.5rem_minmax(0,14rem)_minmax(0,1fr)]">
                        <span className="absolute top-1 -left-[calc(2rem+7px)]">
                          <LogDot what={entry.what} />
                        </span>
                        <time dateTime={entry.at} className="num pt-0.5 text-[14px] whitespace-nowrap text-niebla">
                          {hora(entry.at)}
                        </time>
                        <span className="text-[15px] font-semibold text-tinta">{entry.who}</span>
                        <span className="text-[15.5px] leading-snug text-tinta">
                          {nbsp(entry.what)}
                          <span className="num mt-1 block font-mono text-[12px] text-humo" title={`Huella SHA-256 de la línea ${n}: ${hash}`}>
                            {n} {hash.slice(0, 12)}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          ) : (
            <Empty
              title={needle ? `Nada coincide con «${query.trim()}»` : "Nada que mostrar"}
              action={
                <button type="button" onClick={clear} className={button({ variant: "secondary", size: "sm" })}>
                  Ver toda la bitácora
                </button>
              }
            >
              Prueba con {view.pagos[0] ? `un folio como ${view.pagos[0].entrega.folio}, ` : ""}el nombre de un actor o un municipio.
            </Empty>
          )}
        </motion.div>
      </Capitulo>
    </div>
  );
}
