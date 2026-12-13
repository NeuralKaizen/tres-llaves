"use client";

// El seguimiento de una obra, para quien no está en el sitio: la curva de avance contra el programa pactado, el
// cronograma hito por hito, los números del día a día, las anotaciones de la interventoría con su respuesta y la
// ficha corta que ve la ciudadanía.

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { addDays, dateLong, dateShort, daysBetween, money } from "@/lib/llaves";
import type { NotaVista, ObraVista } from "@/lib/obras/calculo";
import { anotar, cerrarNota, responderNota } from "@/lib/obras/flujo";
import { button, chip, field, fieldLabel, rows, type Tone } from "@/lib/ui";

import { Fotos, folioNumero } from "./folio";

const pct = (valor: number) => `${Math.round(valor)} %`;
const mesCorto = (dia: string) => new Intl.DateTimeFormat("es-CO", { month: "short", timeZone: "UTC" }).format(new Date(`${dia}T12:00:00Z`)).replace(".", "");

/* ---------- La curva de avance ---------- */

const W = 760;
const H = 300;
const M = { top: 16, right: 56, bottom: 30, left: 40 };

/**
 * La curva de avance: lo que debía ir según el programa pactado, lo que la interventoría ya midió en el sitio, lo
 * que está reportado sin medir y la plata que ha salido. La plata nunca puede ir por encima de lo medido.
 */
export function CurvaAvance({ vista, dark = false }: { vista: ObraVista; dark?: boolean }) {
  const { obra, curva, hoy, plazo } = vista;
  const total = Math.max(1, daysBetween(obra.inicio, plazo.fin));
  const x = (dia: string) => M.left + (Math.min(total, Math.max(0, daysBetween(obra.inicio, dia))) / total) * (W - M.left - M.right);
  const y = (valor: number) => M.top + (1 - valor / 100) * (H - M.top - M.bottom);
  const linea = (campo: "programado" | "comprobado" | "reportado") =>
    curva
      .filter((punto) => punto[campo] !== undefined)
      .map((punto, index) => `${index === 0 ? "M" : "L"}${x(punto.fecha).toFixed(1)},${y(punto[campo] ?? 0).toFixed(1)}`)
      .join(" ");
  // La plata sale de golpe, el día de cada giro: se dibuja en escalones.
  const reales = curva.filter((punto) => punto.girado !== undefined);
  const escalones = reales.map((punto, index) => (index === 0 ? `M${x(punto.fecha).toFixed(1)},${y(punto.girado ?? 0).toFixed(1)}` : `H${x(punto.fecha).toFixed(1)} V${y(punto.girado ?? 0).toFixed(1)}`)).join(" ");
  const ultimo = reales.at(-1);
  const meses: string[] = [];
  for (let dia = `${obra.inicio.slice(0, 8)}01`; dia <= plazo.fin; dia = `${addDays(`${dia.slice(0, 8)}28`, 7).slice(0, 8)}01`) if (dia >= obra.inicio) meses.push(dia);
  const tenue = dark ? "stroke-white/12" : "stroke-linea";
  const texto = dark ? "fill-white/55" : "fill-niebla";
  const fuerte = dark ? "fill-white" : "fill-tinta";
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Curva de avance: programado ${pct(vista.programado)}, comprobado ${pct(vista.comprobado)}, girado ${pct(vista.girado)}`}>
        {[0, 25, 50, 75, 100].map((valor) => (
          <g key={valor}>
            <line x1={M.left} x2={W - M.right} y1={y(valor)} y2={y(valor)} className={tenue} strokeWidth={1} />
            <text x={M.left - 8} y={y(valor) + 4} textAnchor="end" className={`num text-[11px] ${texto}`}>
              {valor}
            </text>
          </g>
        ))}
        {meses.map((dia) => (
          <text key={dia} x={x(dia)} y={H - 8} className={`text-[11px] ${texto}`}>
            {mesCorto(dia)}
          </text>
        ))}
        <line x1={x(hoy)} x2={x(hoy)} y1={M.top} y2={H - M.bottom} className={dark ? "stroke-white/50" : "stroke-tinta/50"} strokeWidth={1} strokeDasharray="2 3" />
        <text x={x(hoy)} y={M.top - 4} textAnchor="middle" className={`text-[11px] font-semibold ${fuerte}`}>
          Hoy
        </text>

        <path d={linea("programado")} fill="none" className={dark ? "stroke-white/45" : "stroke-humo"} strokeWidth={2} strokeDasharray="5 5" />
        <path d={escalones} fill="none" className={dark ? "stroke-white" : "stroke-tinta"} strokeWidth={2} />
        <path d={linea("reportado")} fill="none" className="stroke-maiz-400" strokeWidth={2.5} strokeLinecap="round" />
        <path d={linea("comprobado")} fill="none" className={dark ? "stroke-bosque-200" : "stroke-bosque-700"} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
        {ultimo ? (
          <>
            <circle cx={x(ultimo.fecha)} cy={y(ultimo.comprobado ?? 0)} r={5} className={dark ? "fill-bosque-200" : "fill-bosque-700"} />
            <text x={x(ultimo.fecha) + 10} y={y(ultimo.comprobado ?? 0) + 4} className={`num text-[13px] font-semibold ${fuerte}`}>
              {pct(ultimo.comprobado ?? 0)}
            </text>
            <circle cx={x(ultimo.fecha)} cy={y(ultimo.programado)} r={4} className={dark ? "fill-white/45" : "fill-humo"} />
            <text x={x(ultimo.fecha) + 10} y={y(ultimo.programado) - 6} className={`num text-[12px] ${texto}`}>
              {pct(ultimo.programado)}
            </text>
          </>
        ) : null}
      </svg>
      <figcaption className={`mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[13.5px] ${dark ? "text-white/65" : "text-niebla"}`}>
        <span className="inline-flex items-center gap-2">
          <span className={`h-1 w-6 rounded-full ${dark ? "bg-bosque-200" : "bg-bosque-700"}`} aria-hidden />
          Medido y confirmado en el sitio
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-1 w-6 rounded-full bg-maiz-400" aria-hidden />
          Reportado, sin medir
        </span>
        <span className="inline-flex items-center gap-2">
          <span className={`w-6 border-t-2 border-dashed ${dark ? "border-white/45" : "border-humo"}`} aria-hidden />
          Programa pactado
        </span>
        <span className="inline-flex items-center gap-2">
          <span className={`h-0.5 w-6 ${dark ? "bg-white" : "bg-tinta"}`} aria-hidden />
          Plata girada
        </span>
      </figcaption>
    </figure>
  );
}

/* ---------- El cronograma ---------- */

/**
 * El cronograma: cada hito con el tramo en que se pactó hacerlo (la raya fina) y el tramo en que se hizo de
 * verdad (la barra). `compacto` es la versión de la ficha ciudadana: sin fechas escritas.
 */
export function Cronograma({ vista, compacto = false }: { vista: ObraVista; compacto?: boolean }) {
  const { obra, cronograma, hoy, plazo } = vista;
  const fin = [plazo.fin, vista.proyeccion?.fin ?? plazo.fin].sort().at(-1) as string;
  const total = Math.max(1, daysBetween(obra.inicio, fin) + 1);
  const left = (dia: string) => `${(Math.min(total, Math.max(0, daysBetween(obra.inicio, dia))) / total) * 100}%`;
  const width = (desde: string, hasta: string) => `${Math.max(1.2, ((daysBetween(desde, hasta) + 1) / total) * 100)}%`;
  return (
    <div>
      <ol className={compacto ? "grid gap-3" : rows}>
        {cronograma.map(({ hito, realDesde, realHasta, atraso }) => {
          const hecho = hito.estado === "girado" || hito.estado === "por-acta" || hito.estado === "por-factura" || hito.estado === "por-junta" || hito.estado === "frenado";
          const estado: { label: string; tone: Tone } = hecho
            ? atraso > 0
              ? { label: `Terminado ${atraso === 1 ? "un día" : `${atraso} días`} tarde`, tone: "espera" }
              : { label: "Terminado a tiempo", tone: "ok" }
            : realDesde
              ? atraso > 0
                ? { label: `En obra, ${atraso} días tarde`, tone: "alerta" }
                : { label: "En obra", tone: "espera" }
              : hoy > hito.desde
                ? { label: "Debía haber empezado", tone: "alerta" }
                : { label: `Empieza el ${dateShort(hito.desde)}`, tone: "neutral" };
          return (
            <li key={hito.id} className={compacto ? "" : "grid gap-x-8 gap-y-2 py-4 lg:grid-cols-[15rem_minmax(0,1fr)_11rem] lg:items-center"}>
              <p className={`min-w-0 truncate font-semibold text-tinta ${compacto ? "text-[13.5px]" : "text-[15.5px]"}`}>{hito.name}</p>
              <div className={`relative ${compacto ? "mt-1.5 h-3" : "h-6"}`} role="img" aria-label={`${hito.name}: programado del ${dateShort(hito.desde)} al ${dateShort(hito.hasta)}. ${estado.label}`}>
                <span className="absolute inset-y-0 left-0 w-full rounded-full bg-piedra/70" aria-hidden />
                <span className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-humo" style={{ left: left(hito.desde), width: width(hito.desde, hito.hasta) }} aria-hidden />
                {realDesde && realHasta ? (
                  <span
                    className={`absolute rounded-full ${compacto ? "inset-y-0.5" : "inset-y-1.5"} ${hecho ? "bg-bosque-700" : "bg-maiz-400"}`}
                    style={{ left: left(realDesde), width: width(realDesde, realHasta) }}
                    aria-hidden
                  />
                ) : null}
                <span className="absolute inset-y-0 w-px bg-tinta" style={{ left: left(hoy) }} aria-hidden />
              </div>
              {compacto ? null : (
                <p className="lg:text-right">
                  <span className={chip(estado.tone)}>{estado.label}</span>
                </p>
              )}
            </li>
          );
        })}
      </ol>
      <ul className={`flex flex-wrap gap-x-6 gap-y-2 text-niebla ${compacto ? "mt-3 text-[12.5px]" : "mt-5 text-[13.5px]"}`}>
        <li className="inline-flex items-center gap-2">
          <span className="h-[3px] w-6 rounded-full bg-humo" aria-hidden />
          Programa pactado
        </li>
        <li className="inline-flex items-center gap-2">
          <span className="h-2.5 w-6 rounded-full bg-bosque-700" aria-hidden />
          Hecho
        </li>
        <li className="inline-flex items-center gap-2">
          <span className="h-2.5 w-6 rounded-full bg-maiz-400" aria-hidden />
          En obra
        </li>
        <li className="inline-flex items-center gap-2">
          <span className="h-3.5 w-px bg-tinta" aria-hidden />
          Hoy
        </li>
      </ul>
    </div>
  );
}

/* ---------- Los números del día a día ---------- */

/** Lo que una entidad pregunta cada semana, sacado de los folios: nadie lo escribe aparte. */
export function Indicadores({ vista }: { vista: ObraVista }) {
  const { indicadores, sinReporte, proyeccion, plazo } = vista;
  const datos: { label: string; value: string; note: string; tone?: "alerta" }[] = [
    { label: "Días trabajados", value: String(indicadores.trabajados), note: `${indicadores.parados} sin trabajo con motivo` },
    { label: "Días hábiles sin folio", value: String(sinReporte), note: vista.racha > 0 ? `${vista.racha} seguidos hasta ayer` : sinReporte > 0 ? "Ya no se pueden llenar" : "Ninguno hasta hoy", tone: vista.racha >= 2 ? "alerta" : undefined },
    { label: "Personal promedio", value: String(indicadores.personal), note: "personas por día trabajado" },
    { label: "Incidentes de seguridad", value: String(indicadores.incidentes), note: "reportados en los folios", tone: indicadores.incidentes > 0 ? "alerta" : undefined },
    { label: "Fotos en la bitácora", value: String(indicadores.fotos), note: "con la hora en que se subieron" },
    {
      label: "Al ritmo de 3 semanas termina",
      value: proyeccion ? dateShort(proyeccion.fin) : "Sin ritmo",
      note: proyeccion ? (proyeccion.dias > 0 ? `${proyeccion.dias} días después del plazo (${dateShort(plazo.fin)})` : `dentro del plazo (${dateShort(plazo.fin)})`) : "No hay avance en las últimas tres semanas",
      tone: !proyeccion || proyeccion.dias > 0 ? "alerta" : undefined,
    },
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-8 gap-y-8 lg:grid-cols-3">
      {datos.map((dato) => (
        <div key={dato.label} className="min-w-0 border-t border-linea pt-4">
          <dt className="text-[14px] font-medium text-niebla">{dato.label}</dt>
          <dd className={`num mt-2 font-display text-[30px] leading-none font-semibold tracking-[-0.03em] ${dato.tone === "alerta" ? "text-alerta" : "text-tinta"}`}>{dato.value}</dd>
          <dd className="mt-2 text-[13.5px] leading-snug text-niebla">{dato.note}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ---------- Las anotaciones ---------- */

export type RolNota = "contratista" | "interventoria" | "supervision" | "lectura";

const NOTA: Record<NotaVista["estado"], { label: string; tone: Tone }> = {
  abierta: { label: "Espera respuesta", tone: "espera" },
  vencida: { label: "Vencida", tone: "alerta" },
  respondida: { label: "Respondida, por cerrar", tone: "espera" },
  cerrada: { label: "Cerrada", tone: "ok" },
};

const DE = { interventoria: "Interventoría", supervision: "Supervisión de la entidad" } as const;

function Responder({ vista, nota, who }: { vista: ObraVista; nota: NotaVista; who: string }) {
  const [texto, setTexto] = useState("");
  return (
    <form
      className="mt-4 grid max-w-[40rem] gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (texto.trim().length < 15) return;
        responderNota(vista.obra, nota.id, texto.trim(), who);
      }}
    >
      <label htmlFor={`respuesta-${nota.id}`} className="text-[14px] font-medium text-tinta">
        Tu respuesta
      </label>
      <textarea id={`respuesta-${nota.id}`} value={texto} onChange={(event) => setTexto(event.target.value)} rows={2} placeholder="Qué se hizo y con qué soporte" className={`${field} h-auto py-3 leading-relaxed`} />
      <div>
        <button type="submit" disabled={texto.trim().length < 15} className={button({ variant: "go", size: "sm" })}>
          Responder en la bitácora
        </button>
      </div>
    </form>
  );
}

/**
 * Las anotaciones de la interventoría y de la supervisión, con su respuesta y su cierre. El contratista responde;
 * quien escribió la anotación la cierra. Ninguna se borra.
 */
export function Notas({ vista, rol, who, soloAbiertas = false }: { vista: ObraVista; rol: RolNota; who: string; soloAbiertas?: boolean }) {
  const notas = soloAbiertas ? vista.notasAbiertas : vista.notas;
  if (notas.length === 0) return <p className="text-[16px] text-niebla">{soloAbiertas ? "No hay anotaciones abiertas." : "Nadie ha dejado anotaciones en esta bitácora."}</p>;
  return (
    <ul className={rows}>
      {notas.map((nota) => {
        const estado = NOTA[nota.estado];
        return (
          <li key={nota.id} className="grid gap-x-8 gap-y-3 py-6 sm:grid-cols-[11rem_minmax(0,1fr)]">
            <div>
              <p className="text-[15px] font-semibold text-tinta">{dateShort(nota.fecha)}</p>
              <p className="mt-0.5 text-[13.5px] text-niebla">{DE[nota.de]}</p>
              <span className={`${chip(estado.tone)} mt-2`}>{nota.estado === "vencida" ? `Vencida hace ${nota.vencida === 1 ? "un día" : `${nota.vencida} días`}` : estado.label}</span>
            </div>
            <div className="min-w-0">
              <p className="text-[16.5px] leading-snug text-tinta">{nota.texto}</p>
              <p className="mt-1.5 text-[13.5px] leading-snug text-niebla">
                {nota.por}
                {nota.folio ? `, sobre el folio ${folioNumero(nota.folio)}` : ""}. {nota.para === "interventoria" ? "Responde la interventoría" : "Responde el contratista"} antes del {dateShort(nota.plazo)}.
              </p>
              {nota.respuesta ? (
                <p className="mt-4 rounded-[16px] bg-papel px-5 py-4 text-[15px] leading-snug text-tinta">
                  {nota.respuesta.texto}
                  <span className="mt-1.5 block text-[13px] text-niebla">
                    Respondió {nota.respuesta.por} el {dateShort(nota.respuesta.fecha)}
                    {nota.cierre ? `. ${nota.cierre.por} aceptó la respuesta y la cerró el ${dateShort(nota.cierre.fecha)}` : ""}.
                  </span>
                </p>
              ) : null}
              {rol === (nota.para ?? "contratista") && !nota.respuesta ? <Responder vista={vista} nota={nota} who={who} /> : null}
              {nota.estado === "respondida" && rol === nota.de ? (
                <button type="button" onClick={() => cerrarNota(vista.obra, nota.id, who)} className={`${button({ variant: "go", size: "sm" })} mt-4`}>
                  Aceptar la respuesta y cerrar
                </button>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

const PLAZOS = [
  { dias: 2, label: "2 días" },
  { dias: 5, label: "5 días" },
  { dias: 8, label: "8 días" },
];

const DESTINOS = [
  { id: "contratista", label: "El contratista", quien: "el contratista" },
  { id: "interventoria", label: "La interventoría", quien: "la interventoría" },
] as const;

const opcion = (on: boolean) => `h-9 rounded-full px-3.5 text-[13.5px] font-medium ${on ? "bg-tinta text-white" : "bg-white text-tinta ring-1 ring-inset ring-linea hover:ring-humo"}`;

/**
 * El formulario con que la interventoría o la supervisión dejan una anotación. La interventoría le escribe al
 * contratista; la supervisión de la entidad elige (`destinos`) si requiere al contratista o a la interventoría.
 */
export function Anotar({
  vista,
  de,
  who,
  reporte,
  placeholder,
  destinos = false,
  onListo,
}: {
  vista: ObraVista;
  de: "interventoria" | "supervision";
  who: string;
  reporte?: string;
  placeholder?: string;
  destinos?: boolean;
  onListo?: () => void;
}) {
  const [texto, setTexto] = useState("");
  const [dias, setDias] = useState(5);
  const [para, setPara] = useState<"contratista" | "interventoria">("contratista");
  const destino = DESTINOS.find((item) => item.id === para) ?? DESTINOS[0];
  const id = `anotar-${reporte ?? de}`;
  return (
    <form
      className="grid max-w-[44rem] gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (texto.trim().length < 15) return;
        anotar(vista.obra, { de, por: who, texto: texto.trim(), plazo: addDays(vista.hoy, dias), ...(para === "interventoria" ? { para } : {}), ...(reporte ? { reporte } : {}) });
        setTexto("");
        onListo?.();
      }}
    >
      {destinos ? (
        <div role="group" aria-label="A quién requieres" className="flex flex-wrap items-center gap-2">
          <span className="text-[14px] text-niebla">Para</span>
          {DESTINOS.map((item) => (
            <button key={item.id} type="button" aria-pressed={para === item.id} onClick={() => setPara(item.id)} className={opcion(para === item.id)}>
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
      <div>
        <label htmlFor={id} className={fieldLabel}>
          Qué tiene que responder {destino.quien}
        </label>
        <textarea
          id={id}
          value={texto}
          onChange={(event) => setTexto(event.target.value)}
          rows={2}
          placeholder={para === "interventoria" ? "Medir en el sitio los folios que esperan revisión y dejar el resultado en la bitácora" : (placeholder ?? "Entregar el certificado de calidad del acero antes de fundir columnas")}
          className={`${field} h-auto py-3 leading-relaxed`}
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div role="group" aria-label="Plazo para responder" className="flex flex-wrap items-center gap-2">
          <span className="text-[14px] text-niebla">Plazo</span>
          {PLAZOS.map((plazo) => (
            <button key={plazo.dias} type="button" aria-pressed={dias === plazo.dias} onClick={() => setDias(plazo.dias)} className={opcion(dias === plazo.dias)}>
              {plazo.label}
            </button>
          ))}
        </div>
        <button type="submit" disabled={texto.trim().length < 15} className={button({ size: "sm" })}>
          Dejar la anotación
        </button>
      </div>
      <p className="text-[13.5px] text-niebla">Queda en la bitácora con tu nombre y la fecha. No se borra: {destino.quien} la responde y tú la cierras. Vence el {dateLong(addDays(vista.hoy, dias))}.</p>
    </form>
  );
}

/* ---------- La ficha ciudadana ---------- */

/**
 * Lo que cualquiera quiere saber de una obra, sin entrar a nada: cuánta plata se ha invertido, cuánto va, si va a
 * tiempo y cómo se veía la última jornada. Es la ficha que abre el mapa y la que encabeza la página pública.
 */
export function FichaObra({ vista, enlace = true }: { vista: ObraVista; enlace?: boolean }) {
  const { obra, ultimaJornada, plazo } = vista;
  const tarde = vista.atraso > 5;
  return (
    <div className="grid gap-x-12 gap-y-9 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div className="min-w-0">
        <dl className="grid gap-7">
          <div>
            <dt className="flex items-baseline justify-between gap-4 text-[14.5px] font-medium text-niebla">
              Plata invertida
              <span className="num font-display text-[30px] leading-none font-semibold tracking-[-0.03em] text-tinta">{money(vista.giradoValor)}</span>
            </dt>
            <dd className="mt-2.5">
              <span className="flex h-3 w-full overflow-hidden rounded-full bg-piedra" aria-hidden>
                <span className="bg-tinta" style={{ width: `${vista.girado}%` }} />
              </span>
              <span className="mt-2 block text-[13.5px] leading-snug text-niebla">
                {pct(vista.girado)} de los {money(obra.valor)} del contrato. Paga {obra.contratante}, solo por partes terminadas y medidas.
              </span>
            </dd>
          </div>
          <div>
            <dt className="flex items-baseline justify-between gap-4 text-[14.5px] font-medium text-niebla">
              Avance de la obra
              <span className="num font-display text-[30px] leading-none font-semibold tracking-[-0.03em] text-tinta">{pct(vista.comprobado)}</span>
            </dt>
            <dd className="mt-2.5">
              <span className="relative block h-3 w-full rounded-full bg-piedra" aria-hidden>
                <span className="absolute inset-y-0 left-0 rounded-full bg-bosque-700" style={{ width: `${vista.comprobado}%` }} />
                <span className="absolute -inset-y-1 w-0.5 bg-tinta" style={{ left: `${vista.programado}%` }} />
              </span>
              <span className="mt-2 block text-[13.5px] leading-snug text-niebla">
                Medido en el sitio por la interventoría. La raya marca dónde debía ir hoy según el programa: {pct(vista.programado)}.
              </span>
            </dd>
          </div>
          <div>
            <dt className="flex items-baseline justify-between gap-4 text-[14.5px] font-medium text-niebla">
              Cronograma
              <span className={chip(tarde ? "alerta" : "ok")}>{tarde ? `Va ${Math.round(vista.atraso)} puntos atrás` : "Va a tiempo"}</span>
            </dt>
            <dd className="mt-3">
              <Cronograma vista={vista} compacto />
              <span className="mt-3 block text-[13.5px] leading-snug text-niebla">
                Día {plazo.dia} de {obra.plazo}. Debe entregarse el {dateLong(plazo.fin)}
                {vista.proyeccion && vista.proyeccion.dias > 0 ? `; a este ritmo terminaría el ${dateShort(vista.proyeccion.fin)}` : ""}.
              </span>
            </dd>
          </div>
        </dl>
      </div>
      <div className="min-w-0">
        <p className="text-[14.5px] font-medium text-niebla">{ultimaJornada ? `Así se veía en la última jornada con registro, el ${dateShort(ultimaJornada.fecha)}` : "Registro fotográfico"}</p>
        {ultimaJornada ? (
          <>
            <Fotos fotos={ultimaJornada.galeria} fecha={ultimaJornada.fecha} max={2} className="mt-3" />
            <p className="mt-3 text-[14.5px] leading-snug text-tinta">{ultimaJornada.texto}.</p>
          </>
        ) : (
          <p className="mt-3 text-[15px] leading-relaxed text-niebla">El contratista todavía no ha subido fotos.</p>
        )}
        {vista.racha >= 2 ? (
          <p className="mt-4 rounded-[16px] bg-alerta-50 px-4 py-3 text-[14px] leading-snug text-alerta">
            El contratista lleva {vista.racha} días hábiles seguidos sin decir qué se hizo en la obra.
          </p>
        ) : null}
        {enlace ? (
          <Link href={`/emergencias/${obra.emergencia}/obra`} className={`${button({ size: "sm" })} mt-5`}>
            Ver la bitácora pública completa
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        ) : null}
      </div>
    </div>
  );
}
