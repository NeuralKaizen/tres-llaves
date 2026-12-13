"use client";

import { ArrowRight, MapPin } from "lucide-react";
import Link from "next/link";

import { Cifra } from "@/components/base/cifra";
import { Foto } from "@/components/base/foto";
import { Section } from "@/components/base/seccion";
import { Rise, WordReveal } from "@/components/motion/reveal";
import { statusText } from "@/components/shell/emergencia-band";
import { EMERGENCIAS, type EmergenciaId } from "@/lib/datos";
import { useVista } from "@/lib/flujos";
import { dateLong, money, number, percent } from "@/lib/llaves";
import { button, container, display, rows } from "@/lib/ui";

import { MoneyFlow } from "./flujo";
import { NecesidadFila } from "./necesidad-fila";
import { PagoFila, pagoDate } from "./pago-fila";
import { PagoFrenado } from "./pago-frenado";

/** En un celular angosto los botones del encabezado se parten en dos renglones en vez de salirse de la tarjeta. */
const enCelular = "max-w-full max-sm:h-auto max-sm:min-h-12 max-sm:py-3 max-sm:text-left";

function SeeAll({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={button({ variant: "secondary", size: "sm" })}>
      {children}
      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

/** El resumen público de una emergencia: qué pasó, a dónde va la plata, qué falta y qué se frenó. */
export function ResumenEmergencia({ id }: { id: EmergenciaId }) {
  const view = useVista(id);
  const { emergencia, totales } = view;
  const base = `/emergencias/${emergencia.id}`;
  const closed = emergencia.status === "cerrada";

  const frenados = view.pagos.filter((pago) => pago.phase === "frenada" && !pago.rejected && !pago.entrega.decision);
  const girados = view.pagos
    .filter((pago) => pago.phase === "pagada")
    .sort((a, b) => (pagoDate(b) ?? "").localeCompare(pagoDate(a) ?? ""))
    .slice(0, 6);
  const pendientes = [...view.necesidades].filter((necesidad) => necesidad.pending > 0 || necesidad.open > 0).sort((a, b) => b.pending / b.qty - a.pending / a.qty).slice(0, 5);
  const suggested = emergencia.suggestedFrom ? EMERGENCIAS.find((item) => item.id === emergencia.suggestedFrom) : undefined;
  const families = view.emergencia.municipios.reduce((sum, municipio) => sum + municipio.families, 0);

  return (
    <div className="pb-8">
      {/* Portada: la foto, qué pasó y las tres cifras que importan */}
      <div className={`${container} pt-6`}>
        <section className="relative isolate flex min-h-[min(80svh,46rem)] flex-col justify-end overflow-hidden rounded-[36px] bg-noche p-6 text-white sm:p-8 md:p-12">
          <Foto id={emergencia.photo} priority veil="none" className="-z-10" imgClassName="animate-ken-burns" />
          <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/35 to-black/10" />
          <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-black/55 via-transparent to-transparent" />
          <Rise when="mount">
            <p className="text-[15px] font-medium text-white/90">
              {emergencia.kind} en {emergencia.place}, desde el {dateLong(emergencia.start)}
            </p>
          </Rise>
          <WordReveal as="h1" when="mount" delay={0.1} text={emergencia.name} className={`${display} mt-4 max-w-[14ch] max-sm:text-[2.6rem]`} />
          <Rise when="mount" delay={0.35}>
            <p className="mt-6 max-w-[38rem] text-[17px] leading-relaxed text-white/80">{emergencia.summary}</p>
          </Rise>
          <Rise when="mount" delay={0.5}>
            <div className="mt-12 grid gap-8 border-t border-white/20 pt-8 sm:grid-cols-3 lg:max-w-[56rem]">
              <Cifra dark label="Comprometido por todos los actores" value={totales.comprometido} />
              <Cifra dark label="Girado con sus tres llaves" value={totales.girado} note={`${percent(totales.girado, totales.asignado)} % de lo asignado`} />
              <Cifra
                dark
                label={closed ? "Rechazado antes de pagarse" : "Frenado antes de pagarse"}
                value={closed ? totales.rechazado : totales.frenado}
                note={closed ? "Nunca salió de la caja" : `${frenados.length} pagos esperan a una persona`}
              />
            </div>
          </Rise>
          <Rise when="mount" delay={0.6}>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={`${base}/mapa`} className={`${button({ variant: "outlineLight" })} ${enCelular}`}>
                <MapPin className="size-4" aria-hidden />
                Ver el mapa de los {emergencia.municipios.length} municipios
              </Link>
              {emergencia.id === "terremoto-2026" ? (
                <Link href={`${base}/obra`} className={`${button({ variant: "outlineLight" })} ${enCelular}`}>
                  Ver la obra, día por día
                </Link>
              ) : null}
              {emergencia.id === "terremoto-2026" ? (
                <Link href={`${base}/prueba`} className={`${button({ variant: "outlineLight" })} ${enCelular}`}>
                  ¿Y si Tres Llaves hubiera existido?
                </Link>
              ) : null}
            </div>
          </Rise>
        </section>
      </div>

      <div className={container}>
        {/* Contexto en una línea: estado, familias y de dónde salieron los porcentajes */}
        <div className="flex flex-wrap items-center gap-x-8 gap-y-3 py-7 text-[15px] text-niebla">
          <span className="font-semibold text-tinta">{statusText(emergencia)}</span>
          <span>
            {number(families)} familias en el registro de damnificados de {emergencia.municipios.length} municipios
          </span>
          <span>{emergencia.legal}</span>
          {suggested ? (
            <Link href={`/emergencias/${suggested.id}/calificacion`} className="font-medium text-tinta underline decoration-humo underline-offset-4 hover:decoration-tinta">
              Arrancó con el reparto que dejó la emergencia anterior: {suggested.name}
            </Link>
          ) : null}
          {closed ? (
            <Link href={`${base}/calificacion`} className="font-medium text-tinta underline decoration-humo underline-offset-4 hover:decoration-tinta">
              Ver su calificación: {view.calificacion.nota.toLocaleString("es-CO")} de 5
            </Link>
          ) : null}
        </div>
      </div>

      {/* Cada capítulo en su franja: la plata en blanco, lo frenado sobre papel, lo que falta en piedra */}
      <div className="bg-white">
        <div className={container}>
          <Section
            id="plata"
            title="A dónde va cada peso"
            lead={`De ${money(totales.comprometido)} comprometidos, así va la plata hoy. Un pago solo sale cuando giran sus tres llaves.`}
            action={<SeeAll href={`${base}/plata`}>Ver la caja y los topes</SeeAll>}
          >
            <MoneyFlow totales={totales} />
          </Section>
        </div>
      </div>

      {frenados.length > 0 ? (
        <div className={container}>
          <Section
            id="frenados"
            title="Frenados antes de salir"
            lead="Una regla los detuvo y ahora los decide una persona. La plata sigue en la caja."
            action={<SeeAll href={`${base}/pagos?estado=frenada`}>Ver todos los frenados</SeeAll>}
          >
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {frenados.slice(0, 3).map((pago) => (
                <PagoFrenado key={pago.entrega.id} pago={pago} />
              ))}
            </div>
          </Section>
        </div>
      ) : null}

      {!closed && pendientes.length > 0 ? (
        <div className="bg-piedra">
          <div className={container}>
            <Section
              id="falta"
              title="Lo que todavía falta"
              lead="Lo que pidieron las alcaldías en su evaluación de daños y nadie ha terminado de comprar."
              action={
                <div className="flex flex-wrap gap-3">
                  <SeeAll href={`${base}/mapa`}>Ver el mapa</SeeAll>
                  <SeeAll href={`${base}/territorio`}>Ver todo el territorio</SeeAll>
                </div>
              }
            >
              <ul className={rows}>
                {pendientes.map((necesidad) => (
                  <NecesidadFila key={necesidad.id} necesidad={necesidad} />
                ))}
              </ul>
            </Section>
          </div>
        </div>
      ) : null}

      <div className={container}>
        <Section
          id="girados"
          title={closed ? "Los últimos pagos" : "Los últimos pagos girados"}
          lead="Cada pago tiene un folio común: el mismo para quien compra, para el proveedor, para SECOP y para ti."
          action={<SeeAll href={`${base}/pagos`}>Ver los {view.pagos.length} pagos</SeeAll>}
        >
          <ul className={rows}>
            {girados.map((pago) => (
              <PagoFila key={pago.entrega.id} pago={pago} />
            ))}
          </ul>
        </Section>
      </div>
    </div>
  );
}
