"use client";

import { ArrowUpRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";

import { PHASE_TONE, PHASE_WORD } from "@/components/base/llaves";
import { Empty, PageIntro } from "@/components/base/seccion";
import type { Asignacion } from "@/lib/datos";
import { dateShort, money, number, pesos, rubroName } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";
import { misAsignaciones, misPostulaciones, type Postulacion } from "@/lib/proveedor/panel";
import { worst } from "@/lib/revisiones";
import { button, chip, dot, rows } from "@/lib/ui";
import type { Pago } from "@/lib/vista";

import { Encabezado, Franja } from "./capitulo";
import { plural, SinInscripcion, useProveedor, VerMas } from "./comun";
import { tituloConvocatoria, unidadConvocatoria } from "./convocatoria-fila";

/** Mis postulaciones: tus ofertas y qué pasó con cada una, y lo que ya te asignaron. */
export function ProveedorPostulaciones() {
  const { nit, provider, view } = useProveedor();

  if (!nit || !provider) {
    return (
      <div>
        <PageIntro title="Lo que pasó con tus ofertas" lead="Cada oferta que envíes aparece aquí: si sigue abierta, si te la asignaron o a quién se la dieron y a qué precio." />
        <SinInscripcion title="Inscribe tu empresa para postularte" siguiente="/proveedor/convocatorias">
          Cuando estés inscrita, te postulas a las convocatorias abiertas y aquí sigues cada una.
        </SinInscripcion>
      </div>
    );
  }

  const postulaciones = misPostulaciones(view, nit);
  const abiertas = postulaciones.filter((item) => item.estado === "abierta");
  const decididas = postulaciones.filter((item) => item.estado !== "abierta");
  const ganadas = postulaciones.filter((item) => item.estado === "asignada").length;
  const asignaciones = misAsignaciones(view, nit);
  const rubros = provider.rubros.map((rubro) => rubroName(rubro).toLowerCase()).join(" y ");

  const lead = postulaciones.length
    ? `${plural(postulaciones.length, "oferta", "ofertas")} en esta emergencia: ${plural(abiertas.length, "abierta", "abiertas")}, ${plural(ganadas, "asignada", "asignadas")} a ti y ${plural(decididas.length - ganadas, "a otro proveedor", "a otros proveedores")}.`
    : "Todavía no te has postulado en esta emergencia. Cada oferta que envíes aparece aquí, con lo que decidió quien compra.";

  return (
    <div>
      <PageIntro title="Lo que pasó con tus ofertas" lead={lead} />

      {postulaciones.length === 0 ? (
        <Franja tono="blanco" ultima={asignaciones.length === 0}>
          <Empty
            title="Aún no te has postulado"
            action={
              <Link href="/proveedor/convocatorias" className={button()}>
                Ver las convocatorias de {rubros || "tus rubros"}
              </Link>
            }
          >
            Elige una convocatoria abierta, pon tu precio y en cuántos días entregas. Antes de enviar ves lo que revisa la plataforma.
          </Empty>
        </Franja>
      ) : null}

      {abiertas.length > 0 ? (
        <Franja tono="blanco" id="abiertas" ultima={decididas.length === 0 && asignaciones.length === 0}>
          <Encabezado id="abiertas" title="Esperan la decisión" lead="Quien compra ve tu oferta junto a las demás, con las mismas revisiones que viste antes de enviarla." />
          <ul className={rows}>
            {abiertas.map((item) => (
              <PostulacionFila key={item.oferta.id} item={item} />
            ))}
          </ul>
        </Franja>
      ) : null}

      {decididas.length > 0 ? (
        <Franja tono="piedra" id="decididas" ultima={asignaciones.length === 0}>
          <Encabezado
            id="decididas"
            title="Ya se decidieron"
            lead="Cuando no te eligen, ves a quién sí y a qué precio, frente al tuyo: las mismas cifras que ve cualquier persona en la página pública."
          />
          <ul className="space-y-14">
            {decididas.map((item) => (
              <Decidida key={item.oferta.id} item={item} nit={nit} />
            ))}
          </ul>
        </Franja>
      ) : null}

      {asignaciones.length > 0 ? (
        <Franja tono="blanco" id="asignadas" ultima>
          <Encabezado
            id="asignadas"
            title="Lo que ya te asignaron"
            lead="Cada asignación se paga por entregas. Un punto por entrega: verde si ya te giraron, amarillo si espera una llave, rojo si está frenada."
            action={<VerMas href="/proveedor/entregas">Ver tus entregas</VerMas>}
          />
          <ul className={rows}>
            {asignaciones.map(({ asignacion, pagos }) => (
              <AsignacionFila key={asignacion.id} asignacion={asignacion} pagos={pagos} />
            ))}
          </ul>
        </Franja>
      ) : null}
    </div>
  );
}

/**
 * Una oferta ya decidida: lo que ofreciste y qué pasó, y al lado todas las ofertas de la convocatoria en barras,
 * de la más barata a la más cara. Las barras crecen cuando llegas a ellas.
 */
function Decidida({ item, nit }: { item: Postulacion; nit: string }) {
  const reduce = useReducedMotion();
  const { oferta, convocatoria, estado } = item;
  const unidad = unidadConvocatoria(convocatoria);
  const ganadorNit = item.asignacion?.provider;
  const ofertas = [...convocatoria.ofertas].sort((a, b) => a.unitPrice - b.unitPrice);
  const max = Math.max(convocatoria.refPrice, ...ofertas.map((item) => item.unitPrice)) * 1.08;
  return (
    <li className="grid gap-x-16 gap-y-8 border-t border-linea pt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <span className={chip(ESTADO[estado].tone)}>{ESTADO[estado].word}</span>
          <span className="text-[14px] text-niebla">Te postulaste el {dateShort(oferta.date)}</span>
        </div>
        <h3 className="mt-4 font-display text-[24px] leading-[1.15] font-semibold tracking-[-0.025em] text-tinta">{tituloConvocatoria(convocatoria)}</h3>
        <p className="mt-2 text-[15.5px] text-niebla">
          Compra {convocatoria.buyerName}. Ofreciste <span className="num font-semibold text-tinta">{pesos(oferta.unitPrice)}</span> por {unidad} en {oferta.days} días:{" "}
          {money(oferta.amount)}.
        </p>
        <Desenlace item={item} unidad={unidad} otras={convocatoria.ofertas.length - 1} />
      </div>
      <div>
        <p className="text-[14px] font-medium text-niebla">
          {plural(ofertas.length, "oferta", "ofertas")}, de la más barata a la más cara. Referencia: <span className="num text-tinta">{pesos(convocatoria.refPrice)}</span>
        </p>
        <ol className="mt-5 space-y-3.5">
          {ofertas.map((item, index) => {
            const tuya = item.provider === nit;
            const gano = item.provider === ganadorNit;
            return (
              <li key={item.id} className="grid grid-cols-[minmax(0,13rem)_minmax(0,1fr)] items-center gap-4">
                <span className={`truncate text-[14.5px] ${tuya || gano ? "font-semibold text-tinta" : "text-niebla"}`}>
                  {tuya ? "Tu oferta" : (item.supplier?.name ?? item.provider)}
                </span>
                <span className="relative flex h-9 items-center">
                  <motion.span
                    className={`absolute inset-y-0 left-0 rounded-[10px] ${gano ? "bg-bosque-700" : tuya ? "bg-tinta" : "bg-humo/60"}`}
                    initial={reduce ? false : { width: 0 }}
                    whileInView={{ width: `${(item.unitPrice / max) * 100}%` }}
                    viewport={{ once: true, margin: "-60px" }}
                    transition={{ duration: 0.7, delay: index * 0.1, ease: easeSalida }}
                    style={reduce ? { width: `${(item.unitPrice / max) * 100}%` } : undefined}
                  />
                  <span className={`num relative z-10 pl-3 text-[14px] font-semibold ${gano || tuya ? "text-white" : "text-tinta"}`}>
                    {pesos(item.unitPrice)}
                    {gano ? <span className="ml-2 font-medium text-white/75">Ganó, {item.days} días</span> : null}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </li>
  );
}

const ESTADO: Record<Postulacion["estado"], { word: string; tone: "ok" | "espera" | "neutral" }> = {
  abierta: { word: "Abierta", tone: "espera" },
  asignada: { word: "Te la asignaron", tone: "ok" },
  perdida: { word: "No te eligieron", tone: "neutral" },
  cerrada: { word: "Se cerró", tone: "neutral" },
};

/** Una oferta: qué ofreciste y qué pasó. Si no te eligieron, a quién sí y a qué precio. */
function PostulacionFila({ item }: { item: Postulacion }) {
  const { oferta, convocatoria, estado } = item;
  const unidad = unidadConvocatoria(convocatoria);
  const diff = oferta.diff;
  const alerta = estado === "abierta" && worst(oferta.checks) === "frenada" ? oferta.checks.find((check) => check.state === "frenada") : undefined;
  const otras = convocatoria.ofertas.length - 1;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-6 gap-y-3 py-6 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.3fr)_7.5rem_9.5rem] md:px-3">
      <span className="min-w-0">
        <span className="block text-[16px] font-semibold text-tinta">{tituloConvocatoria(convocatoria)}</span>
        <span className="mt-0.5 block text-[14px] text-niebla">
          Compra {convocatoria.buyerName}. Te postulaste el {dateShort(oferta.date)}
        </span>
      </span>
      <span className="num text-right font-display text-[20px] font-semibold tracking-[-0.02em] text-tinta md:order-3">{money(oferta.amount)}</span>
      <span className="col-span-2 min-w-0 md:order-2 md:col-span-1">
        <span className="block text-[15.5px] text-tinta">
          Ofreciste <span className="num font-semibold">{pesos(oferta.unitPrice)}</span> por {unidad}, {number(oferta.qty)} {convocatoria.unit} en {oferta.days} días
        </span>
        <span className="mt-1 block text-[13.5px] leading-snug text-niebla">
          {Math.abs(diff) < 0.01 ? "Igual a la referencia" : `${Math.round(Math.abs(diff) * 100)} % ${diff > 0 ? "sobre" : "por debajo de"} la referencia de ${pesos(convocatoria.refPrice)}`}
        </span>
        <Desenlace item={item} unidad={unidad} otras={otras} />
        {alerta ? <span className="mt-2 block border-l-2 border-alerta pl-3 text-[14px] leading-snug text-tinta">Va con una alerta: {alerta.text}</span> : null}
      </span>
      <span className="col-span-2 md:order-4 md:col-span-1 md:text-right">
        <span className={chip(ESTADO[estado].tone)}>{ESTADO[estado].word}</span>
      </span>
    </li>
  );
}

function Desenlace({ item, unidad, otras }: { item: Postulacion; unidad: string; otras: number }) {
  const { convocatoria, estado } = item;
  if (estado === "abierta") {
    return (
      <span className="mt-3 block text-[14.5px] text-tinta">
        {convocatoria.buyerName} decide antes del {dateShort(convocatoria.closes)}. {otras > 0 ? `Compites con ${plural(otras, "oferta más", "ofertas más")}.` : "Por ahora eres la única oferta."}
      </span>
    );
  }
  if (estado === "asignada") {
    return (
      <span className="mt-3 block text-[14.5px] text-tinta">
        Te la asignaron el {dateShort(item.asignacion?.date ?? convocatoria.closes)}. Sus pagos:{" "}
        {item.pagos.map((pago, index) => (
          <span key={pago.entrega.id}>
            {index > 0 ? ", " : ""}
            <Link href={`/emergencias/${pago.emergencia}/pagos/${pago.entrega.folio}`} className="num font-medium underline decoration-humo underline-offset-4 hover:decoration-tinta">
              {pago.entrega.folio}
            </Link>
          </span>
        ))}
        .
      </span>
    );
  }
  if (estado === "perdida") {
    const ganadora = item.ganadora;
    return (
      <span className="mt-3 block text-[14.5px] text-tinta">
        Se la asignaron a <span className="font-semibold">{item.ganador}</span>
        {ganadora ? (
          <>
            {" "}
            a <span className="num font-semibold">{pesos(ganadora.unitPrice)}</span> por {unidad}, entrega en {ganadora.days} días.
          </>
        ) : item.asignacion ? (
          <>
            {" "}
            a <span className="num font-semibold">{pesos(item.asignacion.unitPrice)}</span> por {unidad}.
          </>
        ) : (
          "."
        )}
      </span>
    );
  }
  return <span className="mt-3 block text-[14.5px] text-niebla">Quien compra la cerró sin asignarla.</span>;
}

/** Una asignación tuya: qué, para quién, a qué precio, y un punto por entrega con su estado. */
function AsignacionFila({ asignacion, pagos }: { asignacion: Asignacion; pagos: Pago[] }) {
  const qty = pagos.reduce((total, pago) => total + pago.entrega.qty, 0);
  const amount = pagos.reduce((total, pago) => total + pago.entrega.amount, 0);
  const buyer = pagos[0]?.buyer ?? asignacion.buyer;
  const giradas = pagos.filter((pago) => pago.phase === "pagada").length;
  return (
    <li>
      <Link
        href="/proveedor/entregas#todas"
        className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 py-6 transition-colors hover:bg-white/70 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.3fr)_7.5rem_9.5rem] md:px-3"
      >
        <span className="min-w-0">
          <span className="block text-[16px] font-semibold text-tinta">{asignacion.title}</span>
          <span className="mt-0.5 block text-[14px] text-niebla">
            Compra {buyer}. Asignada el {dateShort(asignacion.date)}
          </span>
        </span>
        <span className="num text-right font-display text-[20px] font-semibold tracking-[-0.02em] text-tinta md:order-3">{money(amount)}</span>
        <span className="col-span-2 min-w-0 md:order-2 md:col-span-1">
          <span className="block text-[15.5px] text-tinta">
            {number(qty)} {asignacion.unit} a <span className="num font-semibold">{pesos(asignacion.unitPrice)}</span>
          </span>
          <span className="mt-1 block text-[13.5px] text-niebla">
            {plural(pagos.length, "entrega", "entregas")}, {plural(giradas, "girada", "giradas")}
          </span>
        </span>
        <span className="col-span-2 flex items-center gap-2 md:order-4 md:col-span-1 md:justify-end">
          <span className="inline-flex items-center gap-1.5" role="img" aria-label={pagos.map((pago) => `Entrega ${pago.entrega.n}: ${PHASE_WORD[pago.phase].toLowerCase()}`).join(", ")}>
            {pagos.map((pago) => (
              <span key={pago.entrega.id} className={`size-2.5 rounded-full ${pago.rejected ? "bg-humo" : dot[PHASE_TONE[pago.phase]]}`} />
            ))}
          </span>
          <ArrowUpRight className="size-4 text-humo transition-colors group-hover:text-tinta" aria-hidden />
        </span>
      </Link>
    </li>
  );
}
