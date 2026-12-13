"use client";

// El informe semanal de interventoría. Las cifras no se escriben: salen de los folios, las mediciones y las
// anotaciones de la semana. La interventoría escribe el concepto, firma y la supervisión de la entidad lo recibe.

import Link from "next/link";
import { useState, type ReactNode } from "react";

import { useDemo } from "@/lib/demo";
import { dateLong, dateShort, money } from "@/lib/llaves";
import type { ObraVista } from "@/lib/obras/calculo";
import { entregarInforme } from "@/lib/obras/flujo";
import { semanaDe } from "@/lib/obras/informe";
import type { InformeInterventoria } from "@/lib/obras/tipos";
import { button, card, chip, field, fieldLabel, rows } from "@/lib/ui";

const numero = (valor: number) => valor.toLocaleString("es-CO", { maximumFractionDigits: 1 });

/** "Del 7 al 12 de diciembre de 2026", o con los dos meses si la semana cruza de mes. */
const periodo = (desde: string, hasta: string) => (desde.slice(0, 7) === hasta.slice(0, 7) ? `Del ${Number(desde.slice(8))} al ${dateLong(hasta)}` : `Del ${dateShort(desde)} al ${dateLong(hasta)}`);

/** Los informes que la interventoría ha entregado de una obra, del más nuevo al más viejo. */
export function useInformes(obra: string): InformeInterventoria[] {
  const { obras } = useDemo();
  return (obras.informes ?? []).filter((informe) => informe.obra === obra).sort((a, b) => b.numero - a.numero);
}

function Parte({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-10 gap-y-4 border-t border-linea py-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <h3 className="font-display text-[19px] leading-tight font-semibold tracking-[-0.02em] text-tinta">
        <span className="num mr-2 text-niebla">{n}.</span>
        {title}
      </h3>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function Datos({ items }: { items: { label: string; value: string; note?: string }[] }) {
  return (
    <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => (
        <div key={item.label}>
          <dt className="text-[13.5px] text-niebla">{item.label}</dt>
          <dd className="num mt-1 font-display text-[26px] leading-none font-semibold tracking-[-0.03em] text-tinta">{item.value}</dd>
          {item.note ? <dd className="mt-1.5 text-[13px] leading-snug text-niebla">{item.note}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

/** Lo que quedó firmado: el concepto, quién firmó y la foto de la obra en ese momento. */
function Firmado({ informe }: { informe: InformeInterventoria }) {
  return (
    <div className="rounded-[20px] bg-bosque-50 px-6 py-5">
      <p className="text-[16.5px] leading-snug text-tinta">«{informe.concepto}»</p>
      <p className="mt-3 text-[13.5px] leading-snug text-bosque-800">
        Firmado y entregado por {informe.por} el {dateLong(informe.fecha)}, con {Math.round(informe.comprobado)} % medido frente a {Math.round(informe.programado)} % del programa. Ya no se edita.
      </p>
    </div>
  );
}

/** El informe de la semana, para la interventoría: lo lee, escribe su concepto y lo firma. */
export function InformeSemanal({ vista, who }: { vista: ObraVista; who: string }) {
  const { obra } = vista;
  const semana = semanaDe(vista);
  const informes = useInformes(obra.id);
  const entregado = informes.find((informe) => informe.numero === semana.numero);
  const anteriores = informes.filter((informe) => informe.numero !== semana.numero);
  const [concepto, setConcepto] = useState("");
  const listo = concepto.trim().length >= 30;
  const diferencia = Math.round(vista.comprobado - vista.programado);
  // Los folios de semanas anteriores que siguen sin medir.
  const atrasados = Math.max(0, vista.pendientes.length - semana.porMedir);

  return (
    <>
      <article className={`${card} px-6 py-8 sm:px-10 sm:py-10`}>
        <header className="flex flex-wrap items-start justify-between gap-x-10 gap-y-4 pb-8">
          <div className="min-w-0">
            <p className="text-[14px] font-medium text-niebla">Informe semanal de interventoría n.º {semana.numero}</p>
            <h2 className="mt-2 font-display text-[clamp(1.6rem,2.6vw,2.2rem)] leading-[1.1] font-semibold tracking-[-0.03em] text-tinta">
              {periodo(semana.desde, semana.hasta)}
            </h2>
            <p className="mt-3 max-w-[44rem] text-[15px] leading-snug text-niebla">
              {obra.title}. Contrato de obra {obra.contrato.numero}, que construye {obra.contratistaName.replace(/\.$/, "")}. Lo firma por la interventoría {who} y lo recibe la supervisión de {obra.contratante}.
            </p>
          </div>
          <span className={chip(entregado ? "ok" : "espera")}>{entregado ? "Entregado" : "Sin firmar"}</span>
        </header>

        <Parte n={1} title="Avance físico">
          <Datos
            items={[
              { label: "Medido y confirmado", value: `${Math.round(vista.comprobado)} %`, note: "Solo lo que la interventoría midió en el sitio" },
              { label: "Programa pactado", value: `${Math.round(vista.programado)} %`, note: "Lo que debía ir hoy" },
              { label: "Diferencia", value: `${diferencia > 0 ? "+" : ""}${diferencia} puntos`, note: diferencia < 0 ? "Atrás del programa" : "Al día o adelante" },
              { label: "Reportado sin medir", value: `${Math.round(vista.reportado)} %`, note: "No cuenta como avance todavía" },
            ]}
          />
        </Parte>

        <Parte n={2} title="La bitácora de la semana">
          <Datos
            items={[
              { label: "Folios firmados", value: String(semana.folios), note: "Por el residente de obra" },
              { label: "Medidos en el sitio", value: String(semana.medidos), note: semana.noCoinciden ? `${semana.noCoinciden} no coincidieron` : "Ninguno objetado" },
              { label: "Por medir", value: String(semana.porMedir), note: atrasados ? `Más ${atrasados} de semanas anteriores` : semana.porMedir ? "Pendiente de la interventoría" : "Al día" },
              { label: "Días hábiles sin folio", value: String(semana.sinFolio), note: semana.sinFolio ? "Ya no se pueden llenar" : "Ninguno" },
            ]}
          />
          {vista.pendientes.length > 0 ? (
            <p className="mt-6 rounded-[16px] bg-maiz-50 px-5 py-4 text-[14.5px] leading-snug text-tinta">
              {vista.pendientes.length === 1 ? "Tienes un folio sin medir" : `Tienes ${vista.pendientes.length} folios sin medir`}
              {atrasados ? `, ${atrasados} de semanas anteriores` : ""}: el informe sale con ese pendiente a la vista.{" "}
              <Link href="/interventoria" className="font-medium underline decoration-humo underline-offset-4 hover:decoration-tinta">
                Ir a medirlos
              </Link>
            </p>
          ) : null}
        </Parte>

        <Parte n={3} title="Lo ejecutado">
          {semana.ejecutado.length ? (
            <ul className={rows}>
              {semana.ejecutado.map((fila) => (
                <li key={fila.hito} className="grid gap-y-1 py-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-baseline sm:gap-x-8">
                  <span className="text-[16px] font-semibold text-tinta">{fila.hito}</span>
                  <span className="num text-[15px] text-niebla">
                    Reportado {numero(fila.reportado)} {fila.unit}
                  </span>
                  <span className="num text-[15px] font-semibold text-tinta">
                    Medido {numero(fila.medido)} {fila.unit}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[15.5px] text-niebla">No hay cantidades reportadas esta semana.</p>
          )}
        </Parte>

        <Parte n={4} title="Personal, seguridad y registro">
          <Datos
            items={[
              { label: "Personal promedio", value: String(semana.personal), note: "Personas por día trabajado" },
              { label: "Incidentes de seguridad", value: String(semana.incidentes), note: "Reportados en los folios" },
              { label: "Fotos en la bitácora", value: String(semana.fotos), note: "Con la hora en que se subieron" },
            ]}
          />
        </Parte>

        <Parte n={5} title="Plata">
          <p className="max-w-[46rem] text-[16px] leading-relaxed text-tinta">
            Se han girado {money(vista.giradoValor)} de {money(obra.valor)}, el {Math.round(vista.girado)} % del contrato, frente a {Math.round(vista.comprobado)} % de obra medida.{" "}
            {vista.girado <= vista.comprobado ? "La plata no va adelante de la obra." : "La plata va adelante de la obra medida."} Cada giro salió con acta parcial aprobada y factura igual al acta.
          </p>
        </Parte>

        <Parte n={6} title="Anotaciones y alertas">
          <p className="text-[15.5px] leading-relaxed text-tinta">
            {semana.notasAbiertas === 0 ? "No hay anotaciones abiertas" : semana.notasAbiertas === 1 ? "Hay una anotación abierta" : `Hay ${semana.notasAbiertas} anotaciones abiertas`}
            {semana.notasVencidas ? `, ${semana.notasVencidas === 1 ? "una vencida sin respuesta" : `${semana.notasVencidas} vencidas sin respuesta`}` : ""}
            {semana.notasNuevas ? `. Esta semana se ${semana.notasNuevas === 1 ? "dejó una nueva" : `dejaron ${semana.notasNuevas} nuevas`}` : ""}.
          </p>
          {vista.alertas.length ? (
            <ul className="mt-4 grid gap-2">
              {vista.alertas.map((alerta) => (
                <li key={alerta.id} className="flex items-start gap-3 text-[15px] leading-snug text-tinta">
                  <span className={`mt-[7px] size-2 shrink-0 rounded-full ${alerta.tone === "alerta" ? "bg-alerta" : "bg-maiz-400"}`} aria-hidden />
                  {alerta.titulo}
                </li>
              ))}
            </ul>
          ) : null}
        </Parte>

        <Parte n={7} title="Concepto de la interventoría">
          {entregado ? (
            <Firmado informe={entregado} />
          ) : (
            <form
              className="grid max-w-[46rem] gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (!listo) return;
                entregarInforme(obra, { numero: semana.numero, desde: semana.desde, hasta: semana.hasta, concepto: concepto.trim(), por: who, comprobado: vista.comprobado, programado: vista.programado, girado: vista.girado });
              }}
            >
              <div>
                <label htmlFor="concepto-informe" className={fieldLabel}>
                  Lo único que escribes tú
                </label>
                <textarea
                  id="concepto-informe"
                  value={concepto}
                  onChange={(event) => setConcepto(event.target.value)}
                  rows={4}
                  maxLength={600}
                  placeholder="Qué concepto te merece la semana, qué le recomiendas a la entidad y qué le exiges al contratista"
                  className={`${field} h-auto py-3 leading-relaxed`}
                />
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                <button type="submit" disabled={!listo} className={button({ variant: "go" })}>
                  Firmar y entregar a la supervisión
                </button>
                <span className="text-[13.5px] text-niebla">Lo firma {who}. Queda en la bitácora y ya no se edita.</span>
              </div>
            </form>
          )}
        </Parte>
      </article>

      {anteriores.length > 0 ? (
        <div className="mt-12">
          <h3 className="mb-5 font-display text-[22px] font-semibold tracking-[-0.022em] text-tinta">Informes entregados antes</h3>
          <ul className="grid gap-4">
            {anteriores.map((informe) => (
              <li key={informe.id}>
                <p className="mb-2 text-[14px] text-niebla">
                  Informe n.º {informe.numero}, del {dateShort(informe.desde)} al {dateShort(informe.hasta)}
                </p>
                <Firmado informe={informe} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </>
  );
}

/** El informe de la semana, para la supervisión de la entidad: si llegó, lo que dice; si no, que falta. */
export function InformeRecibido({ vista }: { vista: ObraVista }) {
  const semana = semanaDe(vista);
  const informe = useInformes(vista.obra.id).find((item) => item.numero === semana.numero);
  if (!informe) {
    return (
      <p className="max-w-[46rem] text-[16px] leading-relaxed text-niebla">
        La interventoría no ha entregado el informe de esta semana, del {dateShort(semana.desde)} al {dateShort(semana.hasta)}. Se arma solo con los folios y las mediciones; solo falta su concepto y su firma.
      </p>
    );
  }
  return (
    <div className="max-w-[52rem]">
      <p className="mb-3 text-[14px] text-niebla">
        Informe n.º {informe.numero}, del {dateShort(informe.desde)} al {dateShort(informe.hasta)}
      </p>
      <Firmado informe={informe} />
    </div>
  );
}
