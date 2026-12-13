"use client";

// Las obras de reconstrucción, vistas desde la coordinación. La coordinación no contrata, no mide y no paga una
// obra: eso es de la entidad, la interventoría y el contratista. Ve lo mismo que ellos, para saber si la
// reconstrucción va y a quién llamar cuando no.

import { ArrowRight, Eye, HardHat } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Cifra } from "@/components/base/cifra";
import { Empty, PageIntro } from "@/components/base/seccion";
import { DiaADia } from "@/components/obra/folio";
import { Alertas, Hitos } from "@/components/obra/partes";
import { Cronograma, CurvaAvance, Indicadores, Notas } from "@/components/obra/seguimiento";
import { usePanel } from "@/components/shell/panel-shell";
import { dateShort, money } from "@/lib/llaves";
import type { ObraVista } from "@/lib/obras/calculo";
import { useObras } from "@/lib/obras/flujo";
import { button, card, chip, dot, pill, rows, type Tone } from "@/lib/ui";

import { Capitulo, type Tono } from "./partes";

/** En una frase, cómo va la obra frente a su programa. */
function estadoDe(vista: ObraVista): { label: string; tone: Tone } {
  const puntos = Math.round(vista.atraso);
  if (vista.racha >= 2) return { label: `${vista.racha} días hábiles sin folio`, tone: "alerta" };
  if (puntos >= 5) return { label: `Va ${puntos} puntos atrás del programa`, tone: "alerta" };
  if (puntos > 0) return { label: `Va ${puntos} ${puntos === 1 ? "punto" : "puntos"} atrás del programa`, tone: "espera" };
  return { label: "Va con el programa", tone: "ok" };
}

/** Cuántas obras tienen algo que mirar: lo que la portada de la coordinación dice en su primera frase. */
export const obrasConAlertas = (obras: ObraVista[]) => obras.filter((vista) => vista.alertas.length > 0).length;

/* ---------- En la portada ---------- */

function Dato({ label, value, note, children }: { label: string; value: string; note: string; children?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-[13.5px] text-niebla">{label}</p>
      <p className="num mt-1 font-display text-[28px] leading-none font-semibold tracking-[-0.03em] text-tinta">{value}</p>
      {children}
      <p className="mt-2 text-[13.5px] leading-snug text-niebla">{note}</p>
    </div>
  );
}

function ObraTarjeta({ vista }: { vista: ObraVista }) {
  const { obra } = vista;
  const estado = estadoDe(vista);
  const ultimo = vista.reportes[0];
  const alertas = vista.alertas.slice(0, 3);
  return (
    <article className={`${card} overflow-hidden`}>
      <header className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4 px-6 pt-7 pb-6 sm:px-8">
        <div className="flex min-w-0 items-start gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-piedra text-tinta" aria-hidden>
            <HardHat className="size-5" />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-[22px] leading-tight font-semibold tracking-[-0.025em] text-tinta">{obra.title}</h3>
            <p className="mt-1.5 max-w-[44rem] text-[14.5px] leading-snug text-niebla">
              {obra.municipio}. Contrata {obra.contratante}, construye {obra.contratistaName} y mide {obra.interventor}.
            </p>
          </div>
        </div>
        <span className={chip(estado.tone)}>{estado.label}</span>
      </header>

      <div className="grid gap-x-10 gap-y-7 border-t border-linea px-6 py-7 sm:grid-cols-3 sm:px-8">
        <Dato label="Avance medido en el sitio" value={`${Math.round(vista.comprobado)} %`} note={`El programa pactado pide ${Math.round(vista.programado)} % hoy. Día ${vista.plazo.dia} de ${obra.plazo}.`}>
          <div className="relative mt-3 h-2 rounded-full bg-piedra" aria-hidden>
            <span className="absolute inset-y-0 left-0 rounded-full bg-bosque-700" style={{ width: `${Math.min(vista.comprobado, 100)}%` }} />
            <span className="absolute -inset-y-1 w-0.5 bg-tinta" style={{ left: `${Math.min(vista.programado, 100)}%` }} />
          </div>
        </Dato>
        <Dato label="Plata girada" value={money(vista.giradoValor)} note={`${vista.girado} % de ${money(obra.valor)}. Solo sale por hitos con acta aprobada y factura igual al acta.`} />
        <Dato
          label="Folios en la bitácora"
          value={String(vista.reportes.length)}
          note={`${ultimo ? `El último es del ${dateShort(ultimo.fecha)}. ` : ""}${vista.sinReporte > 0 ? `${vista.sinReporte} días hábiles quedaron sin folio.` : "Ningún día hábil sin folio."}`}
        />
      </div>

      {alertas.length > 0 ? (
        <ul className="border-t border-linea px-6 py-2 sm:px-8">
          {alertas.map((alerta) => (
            <li key={alerta.id} className="flex items-start gap-3 border-b border-linea py-4 last:border-b-0">
              <span className={`mt-2 size-2 shrink-0 rounded-full ${dot[alerta.tone]}`} aria-hidden />
              <span className="text-[15px] leading-snug text-tinta">{alerta.titulo}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <footer className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t border-linea bg-papel/60 px-6 py-5 sm:px-8">
        <p className="max-w-[40rem] text-[13.5px] leading-snug text-niebla">
          {vista.alertas.length > 3 ? `Y ${vista.alertas.length - 3} ${vista.alertas.length - 3 === 1 ? "alerta más" : "alertas más"}. ` : ""}
          Responde por la obra {obra.supervisor}, de {obra.contratante}.
        </p>
        <Link href="/coordinacion/obras" className={button({ variant: "secondary", size: "sm" })}>
          Ver la obra completa
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </footer>
    </article>
  );
}

/** El capítulo de la portada: una tarjeta por obra, con lo que la coordinación necesita para saber si llamar. */
export function ObrasHoy({ obras, tono }: { obras: ObraVista[]; tono: Tono }) {
  if (obras.length === 0) return null;
  return (
    <Capitulo
      id="obras"
      tono={tono}
      title={obras.length === 1 ? "La obra de reconstrucción" : "Las obras de reconstrucción"}
      lead={
        obras.length === 1
          ? "No la contratas ni la mides, pero respondes por la emergencia: aquí ves si va con su programa, cuánta plata ha salido y qué dice la bitácora que el contratista firma cada día."
          : "No las contratas ni las mides, pero respondes por la emergencia: aquí ves si van con su programa, cuánta plata ha salido y qué dice la bitácora que el contratista firma cada día."
      }
    >
      <div className="space-y-6">
        {obras.map((vista) => (
          <ObraTarjeta key={vista.obra.id} vista={vista} />
        ))}
      </div>
    </Capitulo>
  );
}

/* ---------- La pestaña Obras ---------- */

function Responsables({ vista }: { vista: ObraVista }) {
  const { obra } = vista;
  const partes = [
    { rol: "Contrata y paga", quien: obra.contratante, persona: `${obra.supervisor}, supervisión del contrato`, hace: "Paga cada hito con acta aprobada y factura igual al acta. Puede requerir al contratista en la bitácora." },
    { rol: "Construye", quien: obra.contratistaName, persona: `${obra.residente}, residente de obra`, hace: "Firma un folio cada día hábil y responde las anotaciones. No puede editar un folio firmado." },
    { rol: "Mide y confirma", quien: obra.interventor, persona: `${obra.residenteInterventoria}, residente de interventoría`, hace: "Mide en el sitio lo reportado, deja anotaciones con plazo y aprueba las actas parciales." },
    { rol: "Ve y confirma", quien: obra.junta, persona: "Con su código", hace: "Dice si ve hecho cada hito. Sin su confirmación no hay acta ni giro." },
  ];
  return (
    <ul className={rows}>
      {partes.map((parte) => (
        <li key={parte.rol} className="grid gap-x-10 gap-y-1 py-5 md:grid-cols-[11rem_minmax(0,1fr)_minmax(0,1.2fr)]">
          <span className="text-[13.5px] font-medium text-niebla">{parte.rol}</span>
          <span className="min-w-0">
            <span className="block text-[16px] font-semibold text-tinta">{parte.quien}</span>
            <span className="block text-[14px] text-niebla">{parte.persona}</span>
          </span>
          <span className="text-[14.5px] leading-snug text-niebla">{parte.hace}</span>
        </li>
      ))}
    </ul>
  );
}

/** La obra entera, en solo lectura: lo mismo que ven la entidad, la interventoría y el contratista. */
export function CoordinacionObras() {
  const { emergencia } = usePanel();
  const obras = useObras(emergencia.id);
  const [sel, setSel] = useState<string | undefined>(undefined);
  const vista = obras.find((item) => item.obra.id === sel) ?? obras[0];

  if (!vista) {
    return (
      <>
        <PageIntro title="Las obras de reconstrucción" lead="Cada obra de la emergencia con su avance medido, su programa, su plata y su bitácora." />
        <div className="py-16">
          <Empty title="Esta emergencia no tiene obras">Cuando una entidad contrate una obra de reconstrucción, aparece aquí con su bitácora.</Empty>
        </div>
      </>
    );
  }

  const { obra } = vista;
  const estado = estadoDe(vista);

  return (
    <div>
      <PageIntro
        title={obra.title}
        lead={`Contrato de obra ${obra.contrato.numero}, en ${obra.municipio}. ${estado.label}: la interventoría ha medido ${Math.round(vista.comprobado)} % y el programa pide ${Math.round(vista.programado)} % hoy.`}
        aside={
          <div className="grid grid-cols-2 gap-8 lg:w-[26rem]">
            <Cifra size="md" tone={estado.tone === "neutral" ? undefined : estado.tone} label="Obra comprobada" value={vista.comprobado} format={(value) => `${Math.round(value)} %`} note={`El programa pide ${Math.round(vista.programado)} %`} />
            <Cifra size="md" label="Plata girada" value={vista.giradoValor} note={`${vista.girado} % de ${money(obra.valor)}`} />
          </div>
        }
      />

      <p className="flex items-start gap-3 border-y border-linea py-5 text-[15px] leading-snug text-niebla">
        <Eye className="mt-0.5 size-4 shrink-0 text-tinta" aria-hidden />
        <span>
          <span className="font-semibold text-tinta">Ves, no intervienes.</span> La coordinación no mide la obra, no aprueba actas y no le escribe al contratista: eso es de la interventoría y de la supervisión de{" "}
          {obra.contratante}. Aquí ves lo mismo que ellos.
        </span>
      </p>

      {obras.length > 1 ? (
        <div className="flex flex-wrap gap-2 py-6" role="group" aria-label="Obras de la emergencia">
          {obras.map((item) => (
            <button key={item.obra.id} type="button" aria-pressed={item.obra.id === obra.id} onClick={() => setSel(item.obra.id)} className={pill(item.obra.id === obra.id)}>
              {item.obra.title}
            </button>
          ))}
        </div>
      ) : (
        <div className="h-16" />
      )}

      {vista.alertas.length > 0 ? (
        <Capitulo id="alertas" tono="blanco" title="Lo que hay que mirar" lead="Las alertas se calculan solas con lo que se firma, se mide y se factura. Las ven igual la entidad, la interventoría y la ciudadanía.">
          <Alertas vista={vista} />
        </Capitulo>
      ) : null}

      <Capitulo
        id="curva"
        tono="piedra"
        title="La obra contra el programa"
        lead={`Hoy debía ir en ${Math.round(vista.programado)} %. La interventoría ha medido ${Math.round(vista.comprobado)} % y se ha girado ${vista.girado} % de la plata: la plata no va adelante de la obra.`}
      >
        <div className="grid gap-x-14 gap-y-12 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <CurvaAvance vista={vista} />
          <Indicadores vista={vista} />
        </div>
      </Capitulo>

      <Capitulo id="responsables" tono="blanco" title="Quién responde por qué" lead="Cuatro partes, cada una con lo suyo. Si algo no va, aquí está a quién le toca.">
        <Responsables vista={vista} />
      </Capitulo>

      <Capitulo id="cronograma" tono="papel" title="El cronograma" lead="Cada hito con las fechas pactadas en el programa de obra y lo que de verdad se ha medido.">
        <Cronograma vista={vista} />
      </Capitulo>

      <Capitulo id="dias" tono="piedra" title="La bitácora, día a día" lead="Toca un día para abrir su folio: qué se hizo, cuánto, con quién, las fotos y qué midió la interventoría. Los días hábiles sin folio quedan marcados.">
        <DiaADia vista={vista} />
      </Capitulo>

      <Capitulo id="anotaciones" tono="blanco" title="Lo que se le ha pedido al contratista" lead="Las anotaciones de la interventoría y de la supervisión, con su plazo, la respuesta y el cierre.">
        <Notas vista={vista} rol="lectura" who="" />
      </Capitulo>

      <Capitulo id="hitos" tono="papel" title="Cada hito, su precio pactado y su soporte" lead="La obra se paga por partes terminadas: acta parcial de la interventoría y factura igual al acta." last>
        <Hitos vista={vista} />
      </Capitulo>
    </div>
  );
}
