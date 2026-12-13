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
import { dateShort, money, pesos, when } from "@/lib/llaves";
import type { HitoVista, ObraVista, ReporteVista } from "@/lib/obras/calculo";
import { obrasDe } from "@/lib/obras/datos";
import { aprobarActa, revisar, useObra } from "@/lib/obras/flujo";
import { button, field, rows } from "@/lib/ui";

import { Expediente } from "./expediente";
import { DiaADia, Folio, folioNumero } from "./folio";
import { InformeSemanal } from "./informe";
import { Alertas, Avance, CodigosJunta, Hitos, Ruta } from "./partes";
import { Anotar, Cronograma, CurvaAvance, Indicadores, Notas } from "./seguimiento";

const CHECKS = [
  { id: "medida", label: "Medí la cantidad en el sitio" },
  { id: "fotos", label: "Las fotos corresponden a lo que vi" },
  { id: "personal", label: "El personal y los equipos coinciden" },
];

/**
 * La revisión de un folio, en el orden en que se hace en la visita: medir, comprobar y decidir. La interventoría
 * puede recibir menos de lo reportado (solo cuenta lo medido), decir que no coincide o dejar una anotación con plazo.
 */
function Revisar({ vista, reporte, who, onListos }: { vista: ObraVista; reporte: ReporteVista; who: string; onListos: (hitos: HitoVista[]) => void }) {
  const { obra } = vista;
  const reportado = reporte.cantidad ?? 0;
  const [medido, setMedido] = useState(String(reportado));
  const [checks, setChecks] = useState<string[]>([]);
  const [modo, setModo] = useState<"revisar" | "objetar" | "anotar">("revisar");
  const [nota, setNota] = useState("");
  const valor = Number(medido.replace(",", "."));
  const medidoOk = Number.isFinite(valor) && valor >= 0 && valor <= reportado;
  const completo = checks.length === CHECKS.length;
  const menos = medidoOk && valor < reportado;

  if (modo === "anotar") {
    return (
      <div>
        <Anotar vista={vista} de="interventoria" who={who} reporte={reporte.id} onListo={() => setModo("revisar")} />
        <button type="button" onClick={() => setModo("revisar")} className={`${button({ variant: "ghost", size: "sm" })} mt-3`}>
          Volver a la revisión
        </button>
      </div>
    );
  }

  if (modo === "objetar") {
    return (
      <form
        className="grid max-w-[40rem] gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (nota.trim().length < 10) return;
          revisar(obra, [reporte.id], "no-coincide", who, nota.trim());
        }}
      >
        <label htmlFor={`nota-${reporte.id}`} className="text-[14px] font-medium text-tinta">
          Qué encontraste en el sitio
        </label>
        <input id={`nota-${reporte.id}`} value={nota} onChange={(event) => setNota(event.target.value)} placeholder="Los muros del costado sur todavía no están levantados" className={field} />
        <p className="text-[13.5px] text-niebla">Lo reportado en este folio no cuenta como avance ni entra en un acta. Queda escrito con tu nombre.</p>
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={nota.trim().length < 10} className={button({ variant: "danger", size: "sm" })}>
            Dejar escrito que no coincide
          </button>
          <button type="button" onClick={() => setModo("revisar")} className={button({ variant: "ghost", size: "sm" })}>
            Volver
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_auto] lg:items-end">
      <div>
        <label htmlFor={`medido-${reporte.id}`} className="mb-2 block text-[14px] font-medium text-tinta">
          Lo que mediste{reporte.unit ? `, en ${reporte.unit}` : ""}
        </label>
        <input id={`medido-${reporte.id}`} inputMode="decimal" value={medido} onChange={(event) => setMedido(event.target.value)} aria-invalid={!medidoOk} disabled={reportado === 0} className={`${field} num`} />
        <p className={`mt-2 text-[13.5px] leading-snug ${medidoOk ? (menos ? "text-maiz-800" : "text-niebla") : "text-alerta"}`}>
          {reportado === 0 ? "Este folio no reporta cantidad terminada." : !medidoOk ? `Entre 0 y ${reportado}, lo reportado.` : menos ? `Recibes menos de lo reportado (${reportado}). Solo lo medido cuenta como avance.` : `El contratista reportó ${reportado}.`}
        </p>
      </div>
      <fieldset className="grid gap-2.5">
        <legend className="mb-2 text-[14px] font-medium text-tinta">Lo que comprobaste en la visita</legend>
        {CHECKS.map((check) => (
          <label key={check.id} className="inline-flex items-center gap-3 text-[15px] text-tinta">
            <input
              type="checkbox"
              checked={checks.includes(check.id)}
              onChange={(event) => setChecks(event.target.checked ? [...checks, check.id] : checks.filter((item) => item !== check.id))}
              className="size-5 accent-[var(--color-bosque-700)]"
            />
            {check.label}
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-2 lg:flex-col lg:items-stretch">
        <button
          type="button"
          disabled={!completo || !medidoOk}
          onClick={() => onListos(revisar(obra, [reporte.id], "confirmado", who, menos ? `midió ${valor} de ${reportado} reportados` : undefined, valor))}
          className={button({ variant: "go", size: "sm" })}
        >
          Confirmar el folio {folioNumero(reporte.folio)}
        </button>
        <button type="button" onClick={() => setModo("anotar")} className={button({ variant: "secondary", size: "sm" })}>
          Dejar una anotación
        </button>
        <button type="button" onClick={() => setModo("objetar")} className={button({ variant: "danger", size: "sm" })}>
          No coincide
        </button>
      </div>
    </div>
  );
}

/** El recorrido de la interventoría, con lo que hay en cada paso: se ve dónde está el trabajo sin buscarlo. */
function Recorrido({ vista }: { vista: ObraVista }) {
  const cuenta = (...estados: HitoVista["estado"][]) => vista.hitos.filter((hito) => estados.includes(hito.estado)).length;
  const porCerrar = vista.notas.filter((nota) => nota.de === "interventoria" && nota.estado === "respondida").length;
  const sinRespuesta = vista.notas.filter((nota) => nota.de === "interventoria" && !nota.respuesta).length;
  const paraMi = vista.notas.filter((nota) => nota.para === "interventoria" && !nota.respuesta).length;
  const pasos = [
    { n: vista.pendientes.length, titulo: "Folios por medir", detalle: vista.indicadores.esperaMax > 0 ? `El más viejo espera hace ${vista.indicadores.esperaMax} días` : "Estás al día", href: "#pendientes" },
    {
      n: porCerrar + sinRespuesta + paraMi,
      titulo: "Anotaciones abiertas",
      detalle: paraMi ? `${paraMi === 1 ? "Un requerimiento de la entidad espera" : `${paraMi} requerimientos de la entidad esperan`} tu respuesta` : `${porCerrar} por cerrar, ${sinRespuesta} sin respuesta`,
      href: "#anotaciones",
    },
    { n: cuenta("por-junta"), titulo: "Hitos esperan a la junta", detalle: "Completos y medidos", href: "/interventoria/actas" },
    { n: cuenta("por-acta"), titulo: "Actas por aprobar", detalle: "Con junta confirmada", href: "/interventoria/actas" },
    { n: cuenta("por-factura", "frenado"), titulo: "Esperan factura", detalle: "Con acta aprobada", href: "/interventoria/actas" },
  ];
  return (
    <ol className="mb-12 grid grid-cols-2 gap-px overflow-hidden rounded-[24px] bg-linea ring-1 ring-linea sm:grid-cols-3 lg:grid-cols-5">
      {pasos.map((paso, index) => (
        <li key={paso.titulo} className="bg-white">
          <Link href={paso.href} className="block h-full px-5 py-5 transition-colors hover:bg-papel">
            <span className="flex items-baseline justify-between gap-3">
              <span className={`num font-display text-[34px] leading-none font-semibold tracking-[-0.03em] ${paso.n > 0 ? "text-tinta" : "text-humo"}`}>{paso.n}</span>
              <span className="num text-[12.5px] text-humo">Paso {index + 1}</span>
            </span>
            <span className="mt-3 block text-[15px] font-semibold text-tinta">{paso.titulo}</span>
            <span className="mt-1 block text-[13px] leading-snug text-niebla">{paso.detalle}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

export type SeccionInterventor = "confirmar" | "actas" | "informe" | "obra" | "expediente";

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

  if (seccion === "informe") {
    return (
      <>
        <PageIntro
          title="Informe semanal"
          lead="Se arma solo con lo que quedó en la bitácora esta semana: folios, mediciones, anotaciones y plata. Tú escribes el concepto y lo firmas; lo recibe la supervisión de la entidad."
          aside={cifras}
        />
        <div className="border-t border-linea py-14 lg:py-16">
          <InformeSemanal vista={vista} who={obra.residenteInterventoria} />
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
        <Capitulo tone="white" id="curva" title="La obra contra el programa" lead={`Hoy debía ir en ${Math.round(vista.programado)} % y lo que has medido es ${Math.round(vista.comprobado)} %. La plata nunca va por encima de lo medido.`}>
          <div className="grid gap-x-14 gap-y-12 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <CurvaAvance vista={vista} />
            <Indicadores vista={vista} />
          </div>
        </Capitulo>
        <Capitulo id="cronograma" title="El cronograma" lead="Cada hito con el tramo pactado y el tramo en que se hizo de verdad.">
          <Cronograma vista={vista} />
        </Capitulo>
        <Capitulo tone="piedra" id="dias" title="La bitácora, folio por folio" lead={`${vista.reportes.length} folios y ${vista.sinReporte} días hábiles sin folio desde el acta de inicio. Toca un día para abrir su folio.`}>
          <DiaADia vista={vista} />
        </Capitulo>
        <Capitulo tone="white" id="ruta" title="Cómo se paga esta obra" lead="El camino completo, en el orden en que pasa. Lo tuyo es medir en el sitio y aprobar el acta.">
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
            Hay {pendientes.length === 1 ? "un folio" : `${pendientes.length} folios`} por medir en el sitio.{" "}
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

  // Lo que la supervisión de la entidad le requirió a la interventoría y sigue sin respuesta.
  const requeridas = vista.notas.filter((nota) => nota.para === "interventoria" && !nota.respuesta);
  const lead = `${
    pendientes.length
      ? `${pendientes.length === 1 ? "Un folio espera" : `${pendientes.length} folios esperan`} tu medición en la obra «${obra.title}». Lo que midas cuenta como avance; lo que no, no.`
      : `No hay folios por medir en la obra «${obra.title}».`
  }${requeridas.length ? ` La supervisión de la entidad te ${requeridas.length === 1 ? "dejó un requerimiento" : `dejó ${requeridas.length} requerimientos`}.` : ""}`;

  return (
    <>
      <PageIntro title="Tu visita de hoy" lead={lead} aside={cifras} />

      {requeridas.map((nota) => (
        <div key={nota.id} className="mb-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-[20px] bg-maiz-50 px-6 py-5" role="status">
          <p className="max-w-[46rem] text-[16px] leading-snug text-tinta">
            <span className="font-semibold">La supervisión de la entidad te requiere{nota.estado === "vencida" ? ", y ya venció" : ""}:</span> «{nota.texto}» {nota.por}. Tienes hasta el {dateShort(nota.plazo)}.
          </p>
          <Link href="#anotaciones" className={button({ size: "sm" })}>
            Responder
          </Link>
        </div>
      ))}

      <Recorrido vista={vista} />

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
        tone="piedra"
        id="pendientes"
        title={pendientes.length ? "Folios por medir" : "Todos los folios están medidos"}
        lead="Quien reporta no confirma. El residente firmó cada folio; tú mides en el sitio, compruebas y decides. Puedes recibir menos de lo reportado."
        action={
          pendientes.length > 1 ? (
            <button type="button" onClick={() => setListos(revisar(obra, pendientes.map((item) => item.id), "confirmado", obra.residenteInterventoria))} className={button({ variant: "secondary", size: "sm" })}>
              Confirmar los {pendientes.length} como vienen
            </button>
          ) : undefined
        }
      >
        {pendientes.length ? (
          <div className="grid gap-8">
            {pendientes.map((reporte) => (
              <Folio key={reporte.id} reporte={reporte}>
                <Revisar vista={vista} reporte={reporte} who={obra.residenteInterventoria} onListos={setListos} />
              </Folio>
            ))}
          </div>
        ) : (
          <p className="text-[16px] text-niebla">Cuando el residente firme otro folio, aparece aquí.</p>
        )}
      </Capitulo>

      <Capitulo
        tone="white"
        id="anotaciones"
        title="Anotaciones y requerimientos"
        lead="Lo que le pides al contratista queda escrito con plazo. Él responde, tú aceptas la respuesta y la cierras. Lo que la supervisión de la entidad te requiere a ti también llega aquí, y lo respondes tú. La entidad ve las que se vencen."
      >
        <Notas vista={vista} rol="interventoria" who={obra.residenteInterventoria} />
        <div className="mt-12 border-t border-linea pt-10">
          <h3 className="mb-6 font-display text-[22px] font-semibold tracking-[-0.022em] text-tinta">Dejar una anotación general</h3>
          <Anotar vista={vista} de="interventoria" who={obra.residenteInterventoria} />
        </div>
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
