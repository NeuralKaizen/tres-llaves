"use client";

// Las pantallas de la interventoría, una por cosa que hace: confirmar en el sitio lo que reportó el contratista,
// aprobar las actas parciales y consultar la obra y su expediente. Quien reporta no confirma, y sin acta aprobada
// el contratista no puede facturar.

import Link from "next/link";
import { useState } from "react";

import { Cifra } from "@/components/base/cifra";
import { Empty, PageIntro } from "@/components/base/seccion";
import { Capitulo } from "@/components/compras/partes";
import { usePanel } from "@/components/shell/panel-shell";
import { money, pesos, when } from "@/lib/llaves";
import type { HitoVista, ReporteVista } from "@/lib/obras/calculo";
import { obrasDe } from "@/lib/obras/datos";
import { aprobarActa, revisar, useObra } from "@/lib/obras/flujo";
import type { Obra } from "@/lib/obras/tipos";
import { button, field, rows } from "@/lib/ui";

import { Expediente } from "./expediente";
import { Alertas, Avance, CodigosJunta, Dias, Hitos, ReporteFila, Ruta } from "./partes";

function Revisar({ obra, reporte, who, onListos }: { obra: Obra; reporte: ReporteVista; who: string; onListos: (hitos: HitoVista[]) => void }) {
  const [objetando, setObjetando] = useState(false);
  const [nota, setNota] = useState("");
  if (objetando) {
    return (
      <form
        className="grid max-w-[34rem] gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (nota.trim().length < 10) return;
          revisar(obra, [reporte.id], "no-coincide", who, nota.trim());
        }}
      >
        <label htmlFor={`nota-${reporte.id}`} className="text-[14px] font-medium text-tinta">
          Qué encontraste en el sitio
        </label>
        <input id={`nota-${reporte.id}`} value={nota} onChange={(event) => setNota(event.target.value)} placeholder="La zapata reportada todavía no está fundida" className={field} />
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={nota.trim().length < 10} className={button({ variant: "danger", size: "sm" })}>
            Dejar escrito que no coincide
          </button>
          <button type="button" onClick={() => setObjetando(false)} className={button({ variant: "ghost", size: "sm" })}>
            Volver
          </button>
        </div>
      </form>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => onListos(revisar(obra, [reporte.id], "confirmado", who))} className={button({ variant: "go", size: "sm" })}>
        Coincide con lo que vi
      </button>
      <button type="button" onClick={() => setObjetando(true)} className={button({ variant: "secondary", size: "sm" })}>
        No coincide
      </button>
    </div>
  );
}

export type SeccionInterventor = "confirmar" | "actas" | "obra" | "expediente";

/** La obra de esta emergencia, para la interventoría. Cada sección es una pestaña del menú. */
export function ObraInterventor({ seccion = "confirmar" }: { seccion?: SeccionInterventor }) {
  const { account, emergencia } = usePanel();
  const vista = useObra(obrasDe(emergencia.id)[0]?.id);
  const [listos, setListos] = useState<HitoVista[]>([]);
  const [aprobada, setAprobada] = useState<string | null>(null);

  if (!vista) {
    return (
      <>
        <PageIntro title="Lo que falta por confirmar" lead="Aquí confirmas en el sitio lo que reporta el contratista de cada obra." />
        <div className="py-16">
          <Empty title="No hay obras en esta emergencia">Cuando se asigne una obra de reconstrucción, sus reportes aparecen aquí.</Empty>
        </div>
      </>
    );
  }

  const { obra, pendientes } = vista;
  const porActa = vista.hitos.filter((hito) => hito.estado === "por-acta");
  const cifras = (
    <div className="grid grid-cols-2 gap-8 lg:w-[26rem]">
      <Cifra size="md" tone="ok" label="Obra comprobada" value={vista.comprobado} format={(value) => `${Math.round(value)} %`} />
      <Cifra size="md" tone="espera" label="Reportado sin confirmar" value={vista.reportado} format={(value) => `${Math.round(value)} %`} />
    </div>
  );

  if (seccion === "expediente") {
    return (
      <>
        <PageIntro title="El expediente del contrato" lead={`${obra.title}. Todo lo que se firmó antes de empezar y lo que la obra va dejando. Lo ven igual el contratista, la interventoría y quien contrata.`} />
        <div className="border-t border-linea py-14 lg:py-16">
          <Expediente vista={vista} />
        </div>
      </>
    );
  }

  if (seccion === "obra") {
    return (
      <>
        <PageIntro title="En qué va la obra" lead={`${obra.title}, que construye ${obra.contratistaName}. La plata solo sale por hitos con tu acta aprobada y una factura igual al acta.`} aside={cifras} />
        <Capitulo
          tone="piedra"
          id="avance"
          title="Obra, plata y plazo"
          lead="El avance sale de las cantidades que confirmaste en el sitio."
          action={
            <Link href={`/emergencias/${obra.emergencia}/obra`} className={button({ variant: "secondary", size: "sm" })}>
              Ver la página pública de la obra
            </Link>
          }
        >
          <Avance vista={vista} />
        </Capitulo>
        <Capitulo tone="white" id="dias" title="Día por día" lead={`${vista.sinReporte} días hábiles sin reporte desde que empezó la obra.`}>
          <Dias vista={vista} />
        </Capitulo>
        <Capitulo id="ruta" title="Cómo se paga esta obra" lead="El camino completo, en el orden en que pasa. Lo tuyo es confirmar en el sitio y aprobar el acta.">
          <Ruta vista={vista} yo="interventoria" />
        </Capitulo>
      </>
    );
  }

  if (seccion === "actas") {
    return (
      <>
        <PageIntro
          title="Actas parciales"
          lead={
            porActa.length
              ? `${porActa.length === 1 ? "Un hito está completo y espera" : `${porActa.length} hitos están completos y esperan`} tu acta parcial. Sin ella, ${obra.contratistaName} no puede facturar.`
              : "No hay actas por aprobar. Un hito llega aquí cuando todo lo suyo está confirmado en el sitio y la junta del barrio lo confirmó con su código."
          }
        />
        {aprobada ? (
          <p className="mb-10 rounded-[20px] bg-bosque-50 px-6 py-5 text-[16px] leading-snug text-bosque-800" role="status">
            {aprobada}
          </p>
        ) : null}
        {porActa.length > 0 ? (
          <Capitulo tone="white" id="actas" title="Por aprobar" lead="El acta dice cuánto se recibe y cuánto vale a los precios pactados en el contrato. Con ella el contratista presenta la factura.">
            <ul className={rows}>
              {porActa.map((hito, index) => (
                <li key={hito.id} className="grid gap-x-10 gap-y-4 py-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
                  <div className="min-w-0">
                    <p className="text-[17px] font-semibold text-tinta">
                      Acta parcial {vista.siguienteActa + index}: {hito.name}
                    </p>
                    <p className="mt-1 max-w-[46rem] text-[15px] leading-snug text-niebla">
                      Confirmaste en el sitio {hito.confirmado} de {hito.qty} {hito.unit}. A {pesos(hito.precio)} por {hito.unitOne ?? hito.unit}, el precio pactado, el acta es por {money(hito.valor)}.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={index > 0}
                    onClick={() => {
                      const acta = aprobarActa(obra, hito.id, account.name);
                      if (acta) setAprobada(`Aprobaste el acta parcial ${acta.numero} por ${money(acta.valor)}. Con esa acta, ${obra.contratistaName} ya puede presentar la factura.`);
                    }}
                    className={button({ variant: "go" })}
                  >
                    Aprobar el acta parcial
                  </button>
                </li>
              ))}
            </ul>
          </Capitulo>
        ) : null}
        {vista.hitos.some((hito) => hito.estado === "por-junta") ? (
          <Capitulo tone="white" id="junta" title="Esperan a la junta" lead="Los confirmaste completos en el sitio. Su acta se aprueba cuando la junta del barrio confirme con su código que los ve hechos.">
            <CodigosJunta vista={vista} />
          </Capitulo>
        ) : null}
        {porActa.length > 0 ? null : pendientes.length > 0 ? (
          <p className="mb-14 text-[16px] text-niebla">
            Hay {pendientes.length === 1 ? "un reporte" : `${pendientes.length} reportes`} por confirmar en el sitio.{" "}
            <Link href="/interventoria" className="font-medium text-tinta underline decoration-humo underline-offset-4 hover:decoration-tinta">
              Ir a confirmar
            </Link>
          </p>
        ) : null}
        <Capitulo tone={porActa.length > 0 ? "papel" : "white"} id="hitos" title="Hito por hito" lead="Cada hito con lo confirmado, su acta, su factura y su pago.">
          <Hitos vista={vista} />
        </Capitulo>
      </>
    );
  }

  const lead = pendientes.length
    ? `${pendientes.length === 1 ? "Un reporte espera" : `${pendientes.length} reportes esperan`} tu visita en la obra «${obra.title}». Lo que confirmes cuenta como avance; lo que no, no.`
    : `No hay reportes por confirmar en la obra «${obra.title}».`;

  return (
    <>
      <PageIntro title="Lo que falta por confirmar" lead={lead} aside={cifras} />

      {listos.length > 0 || porActa.length > 0 ? (
        <div className="mb-10 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-[20px] bg-bosque-50 px-6 py-5" role="status">
          <p className="max-w-[46rem] text-[16px] leading-snug text-bosque-800">
            {listos.length > 0
              ? `${listos.map((hito) => `Con tu confirmación el hito «${hito.name}» quedó completo.`).join(" ")} Todavía no sale plata: ahora la junta del barrio confirma con su código y después apruebas el acta parcial.`
              : `${porActa.length === 1 ? `El hito «${porActa[0].name}» está completo` : `${porActa.length} hitos están completos`}, confirmado en el sitio y por la junta. Todavía no sale plata: falta que apruebes su acta parcial.`}
          </p>
          <Link href="/interventoria/actas" className={button({ variant: "go", size: "sm" })}>
            Ir a las actas
          </Link>
        </div>
      ) : null}

      <Capitulo
        tone="white"
        id="pendientes"
        title={pendientes.length ? "Reportes por confirmar" : "Todo está confirmado"}
        lead="Quien reporta no confirma: el contratista dice qué hizo y tú dices si eso está en el sitio."
        action={
          pendientes.length > 1 ? (
            <button type="button" onClick={() => setListos(revisar(obra, pendientes.map((item) => item.id), "confirmado", account.name))} className={button({ size: "sm" })}>
              Confirmar los {pendientes.length} de esta visita
            </button>
          ) : undefined
        }
      >
        {pendientes.length ? (
          <ul className={rows}>
            {pendientes.map((reporte) => (
              <ReporteFila key={reporte.id} reporte={reporte}>
                <Revisar obra={obra} reporte={reporte} who={account.name} onListos={setListos} />
              </ReporteFila>
            ))}
          </ul>
        ) : (
          <p className="text-[16px] text-niebla">Cuando el contratista reporte otro día, aparece aquí.</p>
        )}
      </Capitulo>

      {vista.alertas.length > 0 || vista.observaciones.length > 0 ? (
        <Capitulo id="alertas" title="Alertas de la obra" lead="Lo mismo que ve cualquiera en la página pública.">
          <Alertas vista={vista} />
          {vista.observaciones.length > 0 ? (
            <ul className="mt-8 grid gap-3">
              {vista.observaciones.map((item) => (
                <li key={item.id} className="rounded-[20px] bg-maiz-50 px-6 py-4 text-[15px] leading-snug text-tinta">
                  «{item.texto}»<span className="mt-1 block text-[13px] text-niebla">Lo dijo una persona de la comunidad el {when(item.at)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </Capitulo>
      ) : null}
    </>
  );
}
