"use client";

// Las piezas que comparten las tres pantallas de una obra: las barras de avance contra plata y plazo, los hitos
// con su precio pactado y su pago, la ruta completa de la plata, la tira de días y la fila de un reporte.

import { Camera, MapPin } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { dateLong, dateShort, money, number, pesos, when } from "@/lib/llaves";
import type { EstadoDia, EstadoReporte, HitoVista, ObraVista, ReporteVista } from "@/lib/obras/calculo";
import { button, chip, dot, rows, type Tone } from "@/lib/ui";

const HATCH = "bg-[repeating-linear-gradient(135deg,var(--color-maiz-400)_0_3px,transparent_3px_7px)]";

const ESTADO: Record<EstadoReporte, { label: string; tone: Tone }> = {
  confirmado: { label: "Confirmado en el sitio", tone: "ok" },
  pendiente: { label: "Espera confirmación", tone: "espera" },
  "no-coincide": { label: "No coincide", tone: "alerta" },
};

const cantidad = (valor: number) => number(Math.round(valor * 10) / 10);
/** "1 zapata", "30 m³ de escombro". */
const medida = (valor: number, item: { unit?: string; unitOne?: string }) => `${cantidad(valor)} ${valor === 1 && item.unitOne ? item.unitOne : item.unit}`;
const pct = (valor: number) => `${Math.round(valor)} %`;

/* ---------- Avance contra plata y plazo ---------- */

function Barra({ label, value, note, dark, children }: { label: string; value: string; note: string; dark: boolean; children: ReactNode }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-6">
        <p className={`text-[15px] font-medium ${dark ? "text-white/75" : "text-tinta"}`}>{label}</p>
        <p className={`num font-display text-[26px] leading-none font-semibold tracking-[-0.03em] ${dark ? "text-white" : "text-tinta"}`}>{value}</p>
      </div>
      <div className={`mt-3 flex h-4 w-full overflow-hidden rounded-full ${dark ? "bg-white/10" : "bg-piedra"}`}>{children}</div>
      <p className={`mt-2 text-[13.5px] leading-snug ${dark ? "text-white/55" : "text-niebla"}`}>{note}</p>
    </div>
  );
}

/** Tres barras con la misma escala: cuánta obra está comprobada, cuánta plata salió y cuánto plazo pasó. */
export function Avance({ vista, dark = false }: { vista: ObraVista; dark?: boolean }) {
  const { obra, comprobado, reportado, girado, giradoValor, plazo } = vista;
  return (
    <div className="grid gap-9">
      <Barra
        dark={dark}
        label="Obra comprobada"
        value={pct(comprobado)}
        note={reportado > 0 ? `Otro ${pct(reportado)} está reportado y espera a que la interventoría lo confirme en el sitio.` : "Todo lo reportado ya fue confirmado en el sitio."}
      >
        <span className={dark ? "bg-bosque-200" : "bg-bosque-700"} style={{ width: `${comprobado}%` }} />
        <span className={HATCH} style={{ width: `${reportado}%` }} />
      </Barra>
      <Barra dark={dark} label="Plata girada" value={pct(girado)} note={`${money(giradoValor)} de ${money(obra.valor)}. Solo sale por hitos con acta aprobada y factura igual al acta.`}>
        <span className={dark ? "bg-white" : "bg-tinta"} style={{ width: `${girado}%` }} />
      </Barra>
      <Barra dark={dark} label="Plazo que ya pasó" value={pct(plazo.transcurrido)} note={`Día ${plazo.dia} de ${obra.plazo}. Debe terminar el ${dateLong(plazo.fin)}.`}>
        <span className={dark ? "bg-white/40" : "bg-humo"} style={{ width: `${plazo.transcurrido}%` }} />
      </Barra>
    </div>
  );
}

/* ---------- Alertas ---------- */

export function Alertas({ vista }: { vista: ObraVista }) {
  if (vista.alertas.length === 0) return null;
  return (
    <ul className={rows}>
      {vista.alertas.map((alerta) => (
        <li key={alerta.id} className="flex items-start gap-4 py-5">
          <span className={`mt-2 size-2.5 shrink-0 rounded-full ${dot[alerta.tone]}`} aria-hidden />
          <span>
            <span className="block text-[17px] font-semibold text-tinta">{alerta.titulo}</span>
            <span className="mt-1 block text-[15px] leading-snug text-niebla">{alerta.detalle}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ---------- Hitos ---------- */

function pagoDe(hito: HitoVista): { label: string; tone: Tone; note: string } {
  const acta = hito.acta ? `Acta parcial ${hito.acta.numero} aprobada el ${dateShort(hito.acta.fecha)}` : "";
  switch (hito.estado) {
    case "girado":
      return { label: "Pagado", tone: "ok", note: `${acta}. Factura ${hito.factura?.numero} igual al acta. Salieron ${money(hito.valor)} el ${hito.giradoEl ? dateShort(hito.giradoEl) : "día de la factura"}` };
    case "frenado":
      return { label: "Factura frenada", tone: "alerta", note: `${acta}. La factura ${hito.factura?.numero} cobra ${money(hito.factura?.valor ?? 0)} y el acta es por ${money(hito.acta?.valor ?? 0)}` };
    case "por-factura":
      return { label: "Espera la factura", tone: "espera", note: `${acta}. Falta que el contratista presente la factura por ${money(hito.valor)}` };
    case "por-acta":
      return { label: "Espera el acta", tone: "espera", note: "Completo, confirmado en el sitio y por la junta. Falta que la interventoría apruebe el acta parcial" };
    case "por-junta":
      return hito.junta?.estado === "no-coincide"
        ? { label: "La junta dice que no", tone: "alerta", note: `Completo y confirmado en el sitio, pero la junta dice que no coincide con lo que ve${hito.junta.nota ? `: «${hito.junta.nota}»` : ""}. No hay acta hasta que confirme` }
        : { label: "Espera a la junta", tone: "espera", note: "Completo y confirmado en el sitio. Falta que la junta del barrio confirme con su código; sin eso no hay acta ni giro" };
    case "en-obra":
      return { label: "En obra", tone: "neutral", note: `Falta confirmar ${medida(hito.qty - hito.confirmado, hito)} para que pueda tener acta` };
    default:
      return { label: "Sin empezar", tone: "neutral", note: "Sin acta no hay factura, y sin factura no hay pago" };
  }
}

/** Cada hito con su precio pactado, lo que va confirmado y en qué paso está su pago. */
export function Hitos({ vista }: { vista: ObraVista }) {
  return (
    <ol className={rows}>
      {vista.hitos.map((hito, index) => {
        const pago = pagoDe(hito);
        return (
          <li key={hito.id} className="grid gap-x-10 gap-y-3 py-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
            <div className="min-w-0">
              <p className="text-[17px] font-semibold text-tinta">
                <span className="num mr-2 font-normal text-niebla">{index + 1}</span>
                {hito.name}
              </p>
              <p className="mt-1 text-[14px] leading-snug text-niebla">
                Pactado: {cantidad(hito.qty)} {hito.unit} a {pesos(hito.precio)} por {hito.unitOne ?? hito.unit}, {money(hito.valor)}
              </p>
            </div>
            <div className="min-w-0 lg:pt-2">
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-piedra">
                <span className="bg-bosque-700" style={{ width: `${hito.avance * 100}%` }} />
                <span className={HATCH} style={{ width: `${(hito.avanceReportado - hito.avance) * 100}%` }} />
              </div>
              <p className="mt-2 text-[14px] text-niebla">
                Confirmado: {cantidad(hito.confirmado)} de {cantidad(hito.qty)}
                {hito.pendiente > 0 ? `. Por confirmar: ${cantidad(hito.pendiente)}` : ""}
              </p>
            </div>
            <div className="min-w-0 lg:text-right">
              <span className={chip(pago.tone)}>{pago.label}</span>
              <p className="mt-2 text-[13.5px] leading-snug text-niebla">{pago.note}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* ---------- La ruta de un pago ---------- */

export type Parte = "contratista" | "interventoria" | "contratante" | "junta";

const QUIEN: Record<Parte, string> = { contratista: "El contratista", interventoria: "La interventoría", contratante: "Quien contrata", junta: "La junta del barrio" };

/**
 * El camino completo de la plata de una obra, en el orden en que pasa: primero se pacta el precio, después se
 * hace y se confirma la obra, después el acta, la factura y el giro. `yo` marca los pasos de quien mira.
 */
export function Ruta({ vista, yo }: { vista: ObraVista; yo?: Parte }) {
  const { obra, hitos } = vista;
  const cuenta = (...estados: HitoVista["estado"][]) => hitos.filter((hito) => estados.includes(hito.estado)).length;
  const conActa = cuenta("por-factura", "frenado", "girado");
  const porActa = cuenta("por-acta");
  const porJunta = cuenta("por-junta");
  const frenadas = cuenta("frenado");
  const pasos: { quien: Parte[]; titulo: string; detalle: string }[] = [
    {
      quien: ["contratante", "contratista"],
      titulo: "Se firma el contrato con los precios pactados",
      detalle: `Contrato de obra ${obra.contrato.numero}, firmado el ${dateLong(obra.contrato.firmado)}: ${money(obra.valor)} en ${hitos.length} hitos, cada uno con cantidad y precio fijos. El precio se discute aquí, antes de empezar, y no después.`,
    },
    {
      quien: ["contratante"],
      titulo: "Se separa la plata y se firma el acta de inicio",
      detalle: `La plata del contrato quedó separada el ${dateShort(obra.contrato.registro)} y la obra empezó el ${dateShort(obra.contrato.actaInicio)}. Sin anticipo: no sale un peso antes de que haya obra.`,
    },
    {
      quien: ["contratista"],
      titulo: "El contratista reporta cada día",
      detalle: `${vista.reportes.length} reportes hasta hoy y ${vista.sinReporte} días hábiles sin reporte. Dice cuánto ejecutó; nunca escribe un porcentaje.`,
    },
    {
      quien: ["interventoria"],
      titulo: "La interventoría confirma en el sitio",
      detalle: vista.pendientes.length ? `${vista.pendientes.length === 1 ? "Un reporte espera" : `${vista.pendientes.length} reportes esperan`} su visita. Solo lo confirmado cuenta como avance.` : "Todo lo reportado está confirmado. Solo lo confirmado cuenta como avance.",
    },
    {
      quien: ["junta"],
      titulo: "La junta del barrio confirma con su código",
      detalle: `Cuando la interventoría confirma un hito completo, a la ${obra.junta.replace(/^Junta/, "junta")} le llega un código. Con él dice si lo ve hecho. Sin su confirmación no hay acta ni giro${porJunta ? `: ${porJunta === 1 ? "un hito la espera" : `${porJunta} hitos la esperan`}` : ""}.`,
    },
    {
      quien: ["interventoria"],
      titulo: "La interventoría aprueba el acta parcial de obra",
      detalle: `Cuando un hito está completo, confirmado en el sitio y por la junta, su acta dice cuánto se recibe y cuánto vale a los precios pactados. Van ${conActa} ${conActa === 1 ? "acta aprobada" : "actas aprobadas"}${porActa ? ` y ${porActa === 1 ? "un hito espera" : `${porActa} hitos esperan`} la suya` : ""}.`,
    },
    {
      quien: ["contratista"],
      titulo: "El contratista presenta la factura con el acta",
      detalle: `Sin acta aprobada no se puede facturar, y la factura tiene que cobrar lo mismo que el acta.${frenadas ? ` Hay ${frenadas === 1 ? "una factura frenada" : `${frenadas} facturas frenadas`} por cobrar otra cosa.` : ""}`,
    },
    {
      quien: ["contratante"],
      titulo: "Sale el pago del hito",
      detalle: `Con las tres llaves: cupo (el contrato y su plata separada), recibido (la junta y el acta aprobada) y datos (la factura igual al acta). Se han girado ${money(vista.giradoValor)} de ${money(obra.valor)}.`,
    },
  ];
  return (
    <ol className={rows}>
      {pasos.map((paso, index) => {
        const mio = Boolean(yo && paso.quien.includes(yo));
        return (
          <li key={paso.titulo} className="grid gap-x-8 gap-y-2 py-5 sm:grid-cols-[2.5rem_minmax(0,1fr)]">
            <span className="num font-display text-[22px] leading-none font-semibold text-niebla">{index + 1}</span>
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[17px] font-semibold text-tinta">
                {paso.titulo}
                {mio ? <span className={chip("ok")}>Tu parte</span> : null}
              </p>
              <p className="mt-1 text-[13.5px] text-niebla">{paso.quien.map((quien) => QUIEN[quien]).join(" y ").replace(" y El", " y el").replace(" y La", " y la")}</p>
              <p className="mt-2 max-w-[52rem] text-[15px] leading-snug text-niebla">{paso.detalle}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* ---------- Día por día ---------- */

const DIA: Record<EstadoDia, { className: string; label: string }> = {
  confirmado: { className: "bg-bosque-700", label: "Reportado y confirmado" },
  pendiente: { className: "bg-maiz-400", label: "Reportado, espera confirmación" },
  "no-coincide": { className: "bg-alerta", label: "No coincidió" },
  "no-trabajo": { className: "bg-humo", label: "No se trabajó, con motivo" },
  descanso: { className: "bg-piedra", label: "Domingo" },
  "sin-reporte": { className: "bg-white ring-2 ring-inset ring-alerta", label: "Sin reporte" },
  hoy: { className: "bg-white ring-2 ring-inset ring-tinta", label: "Hoy, sin reporte todavía" },
};

/** Un cuadro por día desde que empezó la obra: los días sin reporte se ven solos. */
export function Dias({ vista }: { vista: ObraVista }) {
  const usados = (Object.keys(DIA) as EstadoDia[]).filter((estado) => vista.dias.some((dia) => dia.estado === estado));
  return (
    <div>
      <ol className="flex flex-wrap gap-1.5" aria-label="Estado de cada día de la obra">
        {vista.dias.map((dia) => (
          <li key={dia.fecha} title={`${dateShort(dia.fecha)}: ${DIA[dia.estado].label.toLowerCase()}`} className={`size-5 rounded-[5px] ${DIA[dia.estado].className}`}>
            <span className="sr-only">
              {dateShort(dia.fecha)}: {DIA[dia.estado].label}
            </span>
          </li>
        ))}
      </ol>
      <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[13.5px] text-niebla">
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

/* ---------- Un reporte ---------- */

/** El reporte de un día: qué se hizo, con cuánta gente, la foto si la hay y qué dijo quien confirma. */
export function ReporteFila({ reporte, children }: { reporte: ReporteVista; children?: ReactNode }) {
  const estado = ESTADO[reporte.estado];
  return (
    <li className="grid gap-x-8 gap-y-4 py-6 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
      <div>
        <p className="text-[15px] font-semibold text-tinta">{dateShort(reporte.fecha)}</p>
        <span className={`${chip(reporte.trabajado ? estado.tone : "neutral")} mt-2`}>{reporte.trabajado ? estado.label : "No se trabajó"}</span>
      </div>
      <div className="min-w-0">
        <p className="text-[16px] leading-snug text-tinta">{reporte.trabajado ? reporte.texto : reporte.motivo}</p>
        {reporte.trabajado ? (
          <p className="mt-1.5 text-[14px] leading-snug text-niebla">
            {reporte.hitoName ? `${reporte.hitoName}: ${reporte.cantidad ? medida(reporte.cantidad, reporte) : "sin cantidad terminada ese día"}. ` : ""}
            {reporte.personal} personas{reporte.maquinaria ? `, ${reporte.maquinaria.charAt(0).toLowerCase()}${reporte.maquinaria.slice(1)}` : ""}.
          </p>
        ) : null}
        {reporte.revision ? (
          <p className="mt-1.5 text-[14px] leading-snug text-niebla">
            {reporte.revision.estado === "confirmado" ? "Confirmado por" : "No coincidió para"} {reporte.revision.por} en su visita del {dateShort(reporte.revision.fecha)}
            {reporte.revision.nota ? `: ${reporte.revision.nota}` : ""}.
          </p>
        ) : null}
        {reporte.foto ? (
          <figure className="mt-4 max-w-[26rem]">
            {/* Una foto guardada en el navegador como data URL: next/image no aplica. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={reporte.foto} alt={`Foto de la obra el ${dateShort(reporte.fecha)}`} className="w-full rounded-[16px] object-cover" />
            <figcaption className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-niebla">
              {reporte.fotoAt ? (
                <span className="inline-flex items-center gap-1.5">
                  <Camera className="size-3.5" aria-hidden />
                  Subida el {when(reporte.fotoAt)}
                </span>
              ) : null}
              {reporte.lugar ? (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-3.5" aria-hidden />
                  {reporte.lugar.lat.toFixed(4)}, {reporte.lugar.lng.toFixed(4)}
                </span>
              ) : null}
            </figcaption>
          </figure>
        ) : null}
        {children ? <div className="mt-4">{children}</div> : null}
      </div>
    </li>
  );
}

/* ---------- El código de la junta ---------- */

/**
 * Los hitos que esperan a la junta, con su código. En la plataforma real el código le llega a la junta por SMS; en la
 * demo lo ven quien contrata y la interventoría, para poder probar la confirmación.
 */
export function CodigosJunta({ vista }: { vista: ObraVista }) {
  const esperan = vista.hitos.filter((hito) => hito.estado === "por-junta" && hito.codigo);
  if (esperan.length === 0) return null;
  return (
    <ul className={rows}>
      {esperan.map((hito) => (
        <li key={hito.id} className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-5">
          <div className="min-w-0">
            <p className="text-[17px] font-semibold text-tinta">«{hito.name}»</p>
            <p className="mt-1 text-[14px] leading-snug text-niebla">
              {hito.junta?.estado === "no-coincide" ? `La junta dijo que no coincide${hito.junta.nota ? `: «${hito.junta.nota}»` : ""}. ` : ""}
              Código de la {vista.obra.junta.replace(/^Junta/, "junta")}. En la plataforma real le llega por SMS.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <span className="num font-display text-[28px] font-semibold tracking-[0.08em] text-tinta">{hito.codigo}</span>
            <Link href={`/confirmar?codigo=${hito.codigo}`} className={button({ variant: "secondary", size: "sm" })}>
              Confirmar como la junta
            </Link>
          </div>
        </li>
      ))}
    </ul>
  );
}
