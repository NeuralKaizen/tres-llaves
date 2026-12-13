"use client";

// El folio: la hoja de un día de la bitácora, como la de un libro de obra foliado. Dice qué se hizo, cuánto, con
// quién, con qué, cómo estuvo el tiempo y qué pasó con la seguridad; lleva sus fotos, la firma del residente y una
// huella encadenada con la del folio anterior. No se edita ni se borra: lo que haya que corregir va en otro folio
// o en una anotación. Lo ven igual el contratista, la interventoría y la entidad; la ciudadanía ve una versión corta.

import { Camera, ChevronLeft, ChevronRight, Cloud, CloudRain, CloudRainWind, Fingerprint, MapPin, Sun, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { dateLong, dateShort, number, when } from "@/lib/llaves";
import type { EstadoDia, EstadoReporte, ObraVista, ReporteVista } from "@/lib/obras/calculo";
import type { Clima, Cuadrilla, FotoObra } from "@/lib/obras/tipos";
import { button, card, chip, type Tone } from "@/lib/ui";

const ESTADO: Record<EstadoReporte, { label: string; tone: Tone }> = {
  confirmado: { label: "Medido y confirmado", tone: "ok" },
  pendiente: { label: "Espera a la interventoría", tone: "espera" },
  "no-coincide": { label: "No coincide", tone: "alerta" },
};

const CLIMA: Record<Clima, { label: string; Icon: typeof Sun }> = {
  seco: { label: "seco", Icon: Sun },
  nublado: { label: "nublado", Icon: Cloud },
  lluvia: { label: "con lluvia", Icon: CloudRain },
  "lluvia-fuerte": { label: "con lluvia fuerte", Icon: CloudRainWind },
};

export const CLIMAS = Object.keys(CLIMA) as Clima[];
export const climaLabel = (clima: Clima) => CLIMA[clima].label;
export const ClimaIcon = ({ clima, className = "size-4" }: { clima: Clima; className?: string }) => {
  const { Icon } = CLIMA[clima];
  return <Icon className={className} strokeWidth={1.8} aria-hidden />;
};

export const OFICIOS: { id: keyof Cuadrilla; label: string; one: string; className: string }[] = [
  { id: "direccion", label: "Dirección", one: "residente y maestro", className: "bg-tinta" },
  { id: "oficiales", label: "Oficiales", one: "oficiales", className: "bg-tinta/70" },
  { id: "ayudantes", label: "Ayudantes", one: "ayudantes", className: "bg-tinta/45" },
  { id: "operadores", label: "Operadores", one: "operadores", className: "bg-tinta/25" },
  { id: "sst", label: "Seguridad", one: "inspector de seguridad", className: "bg-bosque-600" },
];

const cantidad = (valor: number) => number(Math.round(valor * 10) / 10);
const medida = (valor: number, item: { unit?: string; unitOne?: string }) => `${cantidad(valor)} ${valor === 1 && item.unitOne ? item.unitOne : (item.unit ?? "")}`;
// El servidor y el navegador escriben distinto los espacios de «p. m.»: se dejan normales para que coincidan.
const hora = (iso: string) => new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" }).format(new Date(iso)).replace(/\s+/g, " ");
const diaSemana = (dia: string) => new Intl.DateTimeFormat("es-CO", { weekday: "long", timeZone: "UTC" }).format(new Date(`${dia}T12:00:00Z`));
export const folioNumero = (folio: number) => String(folio).padStart(3, "0");

/* ---------- Fotos ---------- */

/** El registro fotográfico de un día. Tocar una foto la abre grande, con su hora y su pie. */
export function Fotos({ fotos, fecha, max = 4, className = "" }: { fotos: FotoObra[]; fecha: string; max?: number; className?: string }) {
  const [abierta, setAbierta] = useState<number | null>(null);
  const visibles = fotos.slice(0, max);
  const actual = abierta === null ? undefined : fotos[abierta];

  useEffect(() => {
    if (abierta === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAbierta(null);
      if (event.key === "ArrowRight") setAbierta((index) => (index === null ? null : (index + 1) % fotos.length));
      if (event.key === "ArrowLeft") setAbierta((index) => (index === null ? null : (index - 1 + fotos.length) % fotos.length));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [abierta, fotos.length]);

  if (fotos.length === 0) return null;
  return (
    <>
      <ul className={`grid gap-3 ${visibles.length === 1 ? "grid-cols-1" : "grid-cols-2"} ${className}`}>
        {visibles.map((foto, index) => (
          <li key={`${foto.src.slice(-24)}-${index}`} className="min-w-0">
            <button type="button" onClick={() => setAbierta(index)} className="group relative block aspect-[4/3] w-full overflow-hidden rounded-[16px] bg-piedra" aria-label={`Abrir la foto ${index + 1} del ${dateShort(fecha)}${foto.pie ? `: ${foto.pie}` : ""}`}>
              {/* Una foto guardada en el navegador o una de ejemplo: next/image no aplica a las data URL. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={foto.src} alt={foto.pie ?? `Foto de la obra el ${dateShort(fecha)}`} loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
              {foto.at ? (
                <span className="num absolute bottom-2 left-2 inline-flex items-center gap-1.5 rounded-full bg-noche/75 px-2.5 py-1 text-[12px] font-medium text-white">
                  <Camera className="size-3" aria-hidden />
                  {hora(foto.at)}
                </span>
              ) : null}
            </button>
            {foto.pie ? <p className="mt-1.5 text-[13px] leading-snug text-niebla">{foto.pie}</p> : null}
          </li>
        ))}
      </ul>
      {actual ? (
        <div role="dialog" aria-modal="true" aria-label={`Foto de la obra el ${dateShort(fecha)}`} className="fixed inset-0 z-[2000] flex flex-col bg-noche/95 p-4 sm:p-8" onClick={() => setAbierta(null)}>
          <div className="flex items-center justify-between gap-4 text-white">
            <p className="text-[15px]">
              <span className="font-semibold">{dateLong(fecha)}</span>
              {actual.at ? <span className="text-white/65">, {hora(actual.at)}</span> : null}
            </p>
            <button type="button" onClick={() => setAbierta(null)} className={button({ variant: "outlineLight", size: "sm" })}>
              <X className="size-4" aria-hidden />
              Cerrar
            </button>
          </div>
          <div className="relative mt-4 flex min-h-0 flex-1 items-center justify-center" onClick={(event) => event.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={actual.src} alt={actual.pie ?? "Foto de la obra"} className="max-h-full max-w-full rounded-[16px] object-contain" />
            {fotos.length > 1 ? (
              <>
                <button type="button" aria-label="Foto anterior" onClick={() => setAbierta(((abierta ?? 0) - 1 + fotos.length) % fotos.length)} className="absolute left-0 grid size-11 place-items-center rounded-full bg-white text-tinta">
                  <ChevronLeft className="size-5" aria-hidden />
                </button>
                <button type="button" aria-label="Foto siguiente" onClick={() => setAbierta(((abierta ?? 0) + 1) % fotos.length)} className="absolute right-0 grid size-11 place-items-center rounded-full bg-white text-tinta">
                  <ChevronRight className="size-5" aria-hidden />
                </button>
              </>
            ) : null}
          </div>
          <p className="mt-4 text-center text-[14px] leading-snug text-white/75">
            {actual.pie}
            {actual.credito ? <span className="block text-[12.5px] text-white/50">{actual.credito}. No es de esta obra: los datos de la demo son de ejemplo.</span> : null}
          </p>
        </div>
      ) : null}
    </>
  );
}

/* ---------- La cuadrilla ---------- */

/** Un punto por persona, agrupados por oficio: se ve de un vistazo cuánta gente hubo y de qué. */
export function CuadrillaPuntos({ cuadrilla }: { cuadrilla: Cuadrilla }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-3">
      {OFICIOS.filter((oficio) => cuadrilla[oficio.id] > 0).map((oficio) => (
        <li key={oficio.id}>
          <span className="flex flex-wrap gap-1" aria-hidden>
            {Array.from({ length: cuadrilla[oficio.id] }, (_, index) => (
              <span key={index} className={`size-2.5 rounded-full ${oficio.className}`} />
            ))}
          </span>
          <span className="mt-1.5 block text-[12.5px] text-niebla">
            {oficio.label} <span className="num font-semibold text-tinta">{cuadrilla[oficio.id]}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ---------- El folio ---------- */

function Campo({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`min-w-0 ${wide ? "sm:col-span-2" : ""}`}>
      <dt className="text-[13px] font-medium text-niebla">{label}</dt>
      <dd className="mt-1 text-[15px] leading-snug text-tinta">{children}</dd>
    </div>
  );
}

/**
 * La hoja de un día. `nivel="publico"` es lo que ve la ciudadanía: qué se hizo, cuánto, el tiempo, las fotos y si la
 * interventoría lo confirmó. Sin el detalle de la cuadrilla, los materiales ni lo que le pasó a un trabajador.
 */
export function Folio({ reporte, nivel = "completo", children }: { reporte: ReporteVista; nivel?: "completo" | "publico"; children?: ReactNode }) {
  const estado = ESTADO[reporte.estado];
  const completo = nivel === "completo";
  const medido = reporte.revision?.estado === "confirmado" && reporte.revision.cantidad !== undefined && reporte.revision.cantidad < (reporte.cantidad ?? 0);
  return (
    <article className={`${card} overflow-hidden`} aria-label={`Folio ${reporte.folio}, ${dateLong(reporte.fecha)}`}>
      <header className="grid gap-x-8 gap-y-4 border-b border-linea px-6 py-5 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:px-8">
        <p className="flex items-baseline gap-2.5">
          <span className="text-[13px] font-medium text-niebla">Folio</span>
          <span className="num font-display text-[40px] leading-none font-semibold tracking-[-0.04em] text-tinta">{folioNumero(reporte.folio)}</span>
        </p>
        <div className="min-w-0">
          <p className="text-[17px] font-semibold text-tinta first-letter:uppercase">
            {diaSemana(reporte.fecha)} {dateLong(reporte.fecha)}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px] text-niebla">
            {reporte.jornada && reporte.trabajado ? (
              <span className="num">
                Jornada de {reporte.jornada.desde} a {reporte.jornada.hasta}
              </span>
            ) : null}
            {reporte.clima ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <ClimaIcon clima={reporte.clima.manana} />
                  Mañana {climaLabel(reporte.clima.manana)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ClimaIcon clima={reporte.clima.tarde} />
                  Tarde {climaLabel(reporte.clima.tarde)}
                </span>
              </>
            ) : null}
          </p>
        </div>
        <span className={chip(reporte.trabajado ? estado.tone : "neutral")}>{reporte.trabajado ? estado.label : "No se trabajó, con motivo"}</span>
      </header>

      <div className={`grid gap-x-10 gap-y-7 px-6 py-6 sm:px-8 ${reporte.galeria.length > 0 ? "lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]" : ""}`}>
        <div className="min-w-0">
          <p className="text-[18px] leading-snug font-medium text-tinta">{reporte.trabajado ? reporte.texto : reporte.motivo}</p>

          {reporte.trabajado ? (
            <dl className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">
              {reporte.hitoName ? (
                <Campo label={`Ejecutado en «${reporte.hitoName}»`}>
                  <span className="num font-display text-[24px] leading-none font-semibold tracking-[-0.02em]">{reporte.cantidad ? medida(reporte.cantidad, reporte) : "Sin cantidad terminada"}</span>
                  {medido ? (
                    <span className="mt-1.5 block text-[13.5px] text-alerta">
                      La interventoría midió {medida(reporte.revision?.cantidad ?? 0, reporte)}: solo eso cuenta.
                    </span>
                  ) : null}
                </Campo>
              ) : null}
              <Campo label={`Personal: ${reporte.personal} personas`}>
                {completo && reporte.cuadrilla ? <CuadrillaPuntos cuadrilla={reporte.cuadrilla} /> : <span className="text-niebla">En la obra durante la jornada</span>}
              </Campo>
              {reporte.maquinaria ? <Campo label="Maquinaria y equipos">{reporte.maquinaria}</Campo> : null}
              {completo && reporte.materiales ? <Campo label="Materiales que entraron">{reporte.materiales}</Campo> : null}
              {completo && reporte.sst ? (
                <Campo label="Seguridad y salud en el trabajo" wide={Boolean(reporte.sst.nota)}>
                  {reporte.sst.charla ? "Charla de seguridad dada. " : "Sin charla de seguridad. "}
                  <span className={reporte.sst.incidentes > 0 ? "font-semibold text-alerta" : ""}>{reporte.sst.incidentes === 0 ? "Sin incidentes." : reporte.sst.incidentes === 1 ? "Un incidente." : `${reporte.sst.incidentes} incidentes.`}</span>
                  {reporte.sst.nota ? <span className="mt-1 block text-niebla">{reporte.sst.nota}.</span> : null}
                </Campo>
              ) : null}
              {reporte.ambiental ? <Campo label="Escombros y residuos">{reporte.ambiental}</Campo> : null}
              {reporte.novedades ? (
                <Campo label="Novedades" wide>
                  {reporte.novedades}
                </Campo>
              ) : null}
            </dl>
          ) : null}
        </div>

        {reporte.galeria.length > 0 ? (
          <div className="min-w-0">
            <Fotos fotos={reporte.galeria} fecha={reporte.fecha} max={completo ? 4 : 2} />
            {reporte.lugar ? (
              <p className="num mt-3 inline-flex items-center gap-1.5 text-[12.5px] text-niebla">
                <MapPin className="size-3.5" aria-hidden />
                Tomadas en {reporte.lugar.lat.toFixed(4)}, {reporte.lugar.lng.toFixed(4)}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <footer className="grid gap-x-10 gap-y-3 border-t border-linea bg-papel/60 px-6 py-4 text-[13.5px] leading-snug text-niebla sm:grid-cols-2 sm:px-8">
        <p>
          {reporte.firma ? (
            <>
              Firmado por <span className="font-medium text-tinta">{reporte.firma.por}</span>, {reporte.firma.cargo.toLowerCase()}, el {when(reporte.firma.at)}
            </>
          ) : (
            "Folio registrado por el contratista."
          )}
          <span className="num mt-1 flex items-center gap-1.5" title="Huella SHA-256, encadenada con la del folio anterior. Si alguien cambia un folio viejo, las huellas que siguen dejan de coincidir.">
            <Fingerprint className="size-3.5 shrink-0" aria-hidden />
            Sellado: {reporte.huella.slice(0, 8)}…{reporte.huella.slice(-6)}
          </span>
        </p>
        <p>
          {reporte.revision ? (
            <>
              {reporte.revision.estado === "confirmado" ? "Medido y confirmado por" : "No coincidió para"} <span className="font-medium text-tinta">{reporte.revision.por}</span> en su visita del {dateShort(reporte.revision.fecha)}
              {reporte.revision.nota ? `: ${reporte.revision.nota}` : ""}.
            </>
          ) : reporte.trabajado ? (
            reporte.espera > 0 ? (
              `Lleva ${reporte.espera === 1 ? "un día" : `${reporte.espera} días`} esperando a que la interventoría lo mida en el sitio. Mientras tanto no cuenta como avance.`
            ) : (
              "Espera a que la interventoría lo mida en el sitio."
            )
          ) : (
            "Un día sin trabajo con su motivo no es una falta."
          )}
          {reporte.notas.length > 0 ? (
            <span className="mt-1 block">
              {reporte.notas.length === 1 ? "Tiene una anotación" : `Tiene ${reporte.notas.length} anotaciones`} de la interventoría: {reporte.notas.some((nota) => nota.estado !== "cerrada") ? "hay una sin cerrar" : "todas cerradas"}.
            </span>
          ) : null}
        </p>
      </footer>

      {children ? <div className="border-t border-linea px-6 py-6 sm:px-8">{children}</div> : null}
    </article>
  );
}

/* ---------- El calendario ---------- */

const DIA: Record<EstadoDia, { className: string; label: string }> = {
  confirmado: { className: "bg-bosque-700", label: "Con folio, confirmado" },
  pendiente: { className: "bg-maiz-400", label: "Con folio, espera a la interventoría" },
  "no-coincide": { className: "bg-alerta", label: "No coincidió" },
  "no-trabajo": { className: "bg-humo", label: "No se trabajó, con motivo" },
  descanso: { className: "bg-piedra", label: "Domingo" },
  "sin-reporte": { className: "bg-white ring-2 ring-inset ring-alerta", label: "Sin folio" },
  hoy: { className: "bg-white ring-2 ring-inset ring-tinta", label: "Hoy, sin folio todavía" },
};

const SEMANA = ["L", "M", "M", "J", "V", "S", "D"];
const mes = (dia: string) => new Intl.DateTimeFormat("es-CO", { month: "short", timeZone: "UTC" }).format(new Date(`${dia}T12:00:00Z`)).replace(".", "");

/**
 * Un cuadro por día desde el acta de inicio, en semanas de lunes a domingo. Los días sin folio se ven solos, y
 * tocar un día abre su folio.
 */
export function Calendario({ vista, sel, onSel }: { vista: ObraVista; sel?: string; onSel?: (fecha: string) => void }) {
  const usados = (Object.keys(DIA) as EstadoDia[]).filter((estado) => vista.dias.some((dia) => dia.estado === estado));
  // El lunes es la primera fila: se rellenan los días de la primera semana anteriores al inicio.
  const primer = (new Date(`${vista.obra.inicio}T12:00:00Z`).getUTCDay() + 6) % 7;
  const celdas: (ObraVista["dias"][number] | null)[] = [...Array.from({ length: primer }, () => null), ...vista.dias];
  const semanas: (typeof celdas)[] = [];
  for (let n = 0; n < celdas.length; n += 7) semanas.push(celdas.slice(n, n + 7));
  return (
    <div>
      <div className="overflow-x-auto pb-1">
        <div className="inline-grid grid-flow-col grid-rows-[auto_repeat(7,1.5rem)] gap-1.5" role="group" aria-label="Calendario de la bitácora">
          <span aria-hidden />
          {SEMANA.map((letra, index) => (
            <span key={index} className="grid w-5 place-items-center text-[11.5px] text-niebla" aria-hidden>
              {letra}
            </span>
          ))}
          {semanas.map((semana, index) => {
            const primero = semana.find(Boolean);
            const antes = index > 0 ? semanas[index - 1].find(Boolean) : null;
            const etiqueta = primero && (!antes || mes(antes.fecha) !== mes(primero.fecha)) ? mes(primero.fecha) : "";
            return (
              <div key={index} className="contents">
                <span className="h-4 text-[11.5px] leading-4 text-niebla" aria-hidden>
                  {etiqueta}
                </span>
                {Array.from({ length: 7 }, (_, fila) => {
                  const dia = semana[fila];
                  if (!dia) return <span key={fila} className="size-6" aria-hidden />;
                  const elegido = dia.fecha === sel;
                  const clase = `size-6 rounded-[6px] ${DIA[dia.estado].className} ${elegido ? "outline-2 outline-offset-2 outline-tinta" : ""}`;
                  const titulo = `${dateShort(dia.fecha)}: ${DIA[dia.estado].label.toLowerCase()}`;
                  return onSel && dia.estado !== "descanso" ? (
                    <button key={fila} type="button" title={titulo} aria-label={titulo} aria-pressed={elegido} onClick={() => onSel(dia.fecha)} className={`${clase} transition-transform hover:scale-110`} />
                  ) : (
                    <span key={fila} title={titulo} className={clase}>
                      <span className="sr-only">{titulo}</span>
                    </span>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[13.5px] text-niebla">
        {usados.map((estado) => (
          <li key={estado} className="flex items-center gap-2">
            <span className={`size-3.5 rounded-[4px] ${DIA[estado].className}`} aria-hidden />
            {DIA[estado].label}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- El día a día ---------- */

/**
 * La bitácora para hojear: el calendario y, al lado, el folio del día elegido. Abre en el último folio. Un día
 * hábil sin folio se dice tal cual: ya no se puede llenar.
 */
export function DiaADia({ vista, nivel = "completo" }: { vista: ObraVista; nivel?: "completo" | "publico" }) {
  const ultimo = vista.reportes[0]?.fecha;
  const [sel, setSel] = useState<string | undefined>(ultimo);
  const fecha = sel ?? ultimo;
  const reporte = vista.reportes.find((item) => item.fecha === fecha);
  const dia = vista.dias.find((item) => item.fecha === fecha);
  const habiles = vista.dias.filter((item) => item.estado !== "descanso");
  const indice = habiles.findIndex((item) => item.fecha === fecha);
  const mover = (paso: number) => {
    const destino = habiles[indice + paso];
    if (destino) setSel(destino.fecha);
  };
  return (
    <div className="grid gap-x-12 gap-y-10 xl:grid-cols-[19rem_minmax(0,1fr)] xl:items-start">
      <div className="min-w-0">
        <Calendario vista={vista} sel={fecha} onSel={setSel} />
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => mover(-1)} disabled={indice <= 0} className={button({ variant: "secondary", size: "sm" })}>
            <ChevronLeft className="size-4" aria-hidden />
            Día anterior
          </button>
          <button type="button" onClick={() => mover(1)} disabled={indice < 0 || indice >= habiles.length - 1} className={button({ variant: "secondary", size: "sm" })}>
            Día siguiente
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      </div>
      <div className="min-w-0" aria-live="polite">
        {reporte ? (
          <Folio reporte={reporte} nivel={nivel} />
        ) : fecha && dia ? (
          <div className={`${card} px-6 py-8 sm:px-8`}>
            <p className="text-[17px] font-semibold text-tinta first-letter:uppercase">{dateLong(fecha)}</p>
            <p className="mt-2 max-w-[38rem] text-[15.5px] leading-relaxed text-niebla">
              {dia.estado === "hoy"
                ? "Hoy todavía no hay folio. El contratista tiene hasta el final del día para firmarlo."
                : "Este día hábil no tiene folio. El contratista no dijo qué se hizo, y un folio no se puede llenar después: el hueco queda a la vista de la interventoría, de la entidad y de la ciudadanía."}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
