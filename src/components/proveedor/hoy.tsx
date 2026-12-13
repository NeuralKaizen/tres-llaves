"use client";

import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Cifra } from "@/components/base/cifra";
import { PageIntro } from "@/components/base/seccion";
import { ObraHoyContratista } from "@/components/obra/hoy";
import { HOY } from "@/lib/datos";
import { dateTiny, money, rubroName } from "@/lib/llaves";
import { obraDelContratista } from "@/lib/obras/datos";
import { useObra } from "@/lib/obras/flujo";
import { reglaEnPalabras, tramoDe } from "@/lib/proveedor/inscripcion";
import { convocatoriasAbiertas, esperaFactura, estadoDe, misPagos, resumenDe, type Estado } from "@/lib/proveedor/panel";
import { button, chip, dot, rows } from "@/lib/ui";
import { providerRoom, type Pago } from "@/lib/vista";

import { Encabezado, Franja, Sello } from "./capitulo";
import { plural, useProveedor, VerMas } from "./comun";
import { ConvocatoriaFila } from "./convocatoria-fila";
import { ReciboEntrega } from "./recibo";
import { ReglaDelTiempo } from "./regla-tiempo";
import { TopeBarra } from "./tope";

const TONO = { espera: "espera", frenada: "alerta", pagada: "ok" } as const;

/** Hoy, para el proveedor: cuándo le pagan y qué le falta. Sin inscripción, la invitación a inscribirse. */
export function ProveedorHoy() {
  const { nit, provider, emergencia, view, todos } = useProveedor();
  const [elegida, setElegida] = useState<string | null>(null);
  const obraVista = useObra(obraDelContratista(nit)?.id);
  if (!nit || !provider) return <Portada />;
  // Quien construye una obra la ve primero: es lo que tiene entre manos en esta emergencia.
  const obra = obraVista && obraVista.obra.emergencia === emergencia.id ? obraVista : undefined;

  const pagos = misPagos(view, nit);
  const resumen = resumenDe(pagos);
  const room = providerRoom(provider, view);
  const facturas = pagos.filter(esperaFactura);
  // Lo que falta por cobrar: primero lo que depende de ti, después lo que espera y al final lo frenado.
  const peso = (pago: Pago) => (esperaFactura(pago) ? 0 : pago.phase === "espera" ? 1 : 2);
  const porCobrar = pagos.filter((pago) => !pago.rejected && pago.phase !== "pagada").sort((a, b) => peso(a) - peso(b));
  const girados = pagos
    .filter((pago) => pago.phase === "pagada")
    .sort((a, b) => (b.entrega.paid ?? "").localeCompare(a.entrega.paid ?? ""));
  const { mias, otras } = convocatoriasAbiertas(view, provider);
  const rubros = provider.rubros.map((rubro) => rubroName(rubro).toLowerCase()).join(" y ");
  const activa = emergencia.status === "activa";
  const estados = new Map<string, Estado>(pagos.map((pago) => [pago.entrega.id, estadoDe(pago, todos)]));
  const actual = porCobrar.find((pago) => pago.entrega.id === elegida) ?? porCobrar[0];

  const lead =
    obra && pagos.length === 0
      ? `Construyes «${obra.obra.title}». Te han girado ${money(obra.giradoValor)} de ${money(obra.obra.valor)} y la obra va en ${Math.round(obra.comprobado)} % comprobado en el sitio.`
      : pagos.length === 0
      ? `${provider.name} todavía no tiene entregas en esta emergencia. Empieza por postularte a una convocatoria${rubros ? ` de ${rubros}` : ""}.`
      : `Te han girado ${money(resumen.girado)} en esta emergencia y tienes ${money(resumen.espera + resumen.frenado)} por cobrar en ${plural(porCobrar.length, "entrega", "entregas")}${
          facturas.length ? `. ${facturas.length === 1 ? "Una espera" : `${facturas.length} esperan`} tu factura` : ""
        }.`;

  const tope = (
    <Franja tono={pagos.length === 0 ? "piedra" : "blanco"} id="tope">
      <Encabezado
        id="tope"
        title={`Te quedan ${money(room.room)} de tope`}
        lead={`${reglaEnPalabras(provider, emergencia)}. Todo lo que te asignen en esta emergencia cuenta contra ese tope.`}
        action={<VerMas href="/proveedor/empresa#tope">Ver la regla del tiempo</VerMas>}
      />
      <TopeBarra cap={room.cap} room={room.room} resumen={resumen} track={pagos.length === 0 ? "bg-white" : "bg-piedra"} />
    </Franja>
  );

  const convocatorias = activa ? (
    <Franja tono={pagos.length === 0 ? "blanco" : "papel"} id="convocatorias">
      <Encabezado
        id="convocatorias"
        title={mias.length ? `Convocatorias abiertas de ${rubros}` : "Convocatorias abiertas"}
        lead={
          mias.length
            ? "Te postulas con tu precio, tu cantidad y en cuántos días entregas. Antes de enviar ves lo que revisa la plataforma."
            : `No hay convocatorias de ${rubros || "tus rubros"} abiertas ahora. Estas son las de otros rubros.`
        }
        action={<VerMas href="/proveedor/convocatorias">Ver todas las convocatorias</VerMas>}
      />
      {mias.length || otras.length ? (
        <ul className={rows}>
          {(mias.length ? mias : otras.slice(0, 3)).map((convocatoria) => (
            <ConvocatoriaFila key={convocatoria.id} convocatoria={convocatoria} postulada={convocatoria.ofertas.some((oferta) => oferta.provider === nit)} />
          ))}
        </ul>
      ) : (
        <p className="text-[16px] text-niebla">No hay convocatorias abiertas en esta emergencia.</p>
      )}
    </Franja>
  ) : null;

  return (
    <div>
      <PageIntro title="Cuándo te pagan y qué te falta" lead={lead}>
        {provider.status === "revision" ? (
          <p className="flex flex-wrap items-center gap-3 text-[15px] text-niebla">
            <span className={chip("espera")}>Tu empresa está en revisión</span>
            Una persona la revisa. Mientras tanto tu tope es de {money(room.cap)}.
          </p>
        ) : null}
      </PageIntro>

      {pagos.length > 0 ? (
        <div className="grid gap-8 border-t border-linea pt-8 pb-16 sm:grid-cols-3 lg:pb-20">
          <Cifra label="Ya te giraron" value={resumen.girado} tone="ok" note={plural(resumen.n.girado, "entrega con sus tres llaves", "entregas con sus tres llaves")} />
          <Cifra
            label="Espera una llave"
            value={resumen.espera}
            tone={resumen.espera > 0 ? "espera" : "neutral"}
            note={resumen.n.espera ? plural(resumen.n.espera, "entrega", "entregas") : "Nada en espera"}
          />
          <Cifra label="Frenado" value={resumen.frenado} tone={resumen.frenado > 0 ? "alerta" : "neutral"} note={resumen.n.frenado ? "Lo decide coordinación" : "Nada frenado"} />
        </div>
      ) : null}

      {obra ? <ObraHoyContratista /> : null}

      {pagos.length === 0 ? (
        // Sin entregas de suministros: a quien construye una obra no se le ofrece postularse a comprar kits.
        obra ? null : (
          <>
            {convocatorias}
            {tope}
          </>
        )
      ) : (
        <>
          <Franja tono="piedra" id="cobrar">
            {actual ? (
              <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-20">
                <div>
                  <Encabezado
                    id="cobrar"
                    title="Cuándo te paga cada entrega"
                    lead="Elige una entrega y mira su recibo: sus tres llaves y lo que falta para que salga la plata. Lo frenado lo decide coordinación."
                  />
                  <ul className="space-y-2" aria-label="Entregas por cobrar">
                    {porCobrar.map((pago) => {
                      const estado = estados.get(pago.entrega.id);
                      const on = pago.entrega.id === actual.entrega.id;
                      return (
                        <li key={pago.entrega.id}>
                          <button
                            type="button"
                            aria-pressed={on}
                            onClick={() => setElegida(pago.entrega.id)}
                            className={`grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-4 rounded-[20px] px-5 py-4 text-left transition-colors duration-200 ${
                              on ? "bg-white shadow-[0_12px_30px_-20px_rgba(23,33,31,0.35)]" : "hover:bg-white/50"
                            }`}
                          >
                            <span className={`mt-2 size-2.5 rounded-full ${dot[TONO[pago.phase]]}`} aria-hidden />
                            <span className="min-w-0">
                              <span className="block text-[16px] font-semibold text-tinta">
                                {pago.asignacion.title}
                                <span className="font-normal text-niebla">, entrega {pago.entrega.n}</span>
                              </span>
                              <span className={`mt-1 block text-[14.5px] leading-snug ${estado?.tuyo ? "font-semibold text-tinta" : pago.phase === "frenada" ? "text-alerta" : "text-niebla"}`}>
                                {estado?.text}
                              </span>
                            </span>
                            <span className="num font-display text-[19px] font-semibold tracking-[-0.02em] text-tinta">{money(pago.entrega.amount)}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
                <div className="lg:sticky lg:top-40 lg:h-fit">
                  <ReciboEntrega pago={actual} estado={estados.get(actual.entrega.id) ?? estadoDe(actual, todos)} />
                </div>
              </div>
            ) : (
              <Encabezado id="cobrar" title="No te deben nada" lead="Todo lo que entregaste en esta emergencia ya se giró con sus tres llaves." />
            )}
          </Franja>
          {tope}
          {convocatorias}
          {girados.length > 0 ? (
            <Franja tono="noche" id="girados" ultima>
              <div className="grid gap-12 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-20">
                <div>
                  <Encabezado id="girados" dark title="Lo que ya te giraron" lead="Cada pago con su folio común: el mismo que ven quien compra, la junta y cualquier persona." />
                  <Cifra dark size="xl" label="En esta emergencia" value={resumen.girado} note={plural(resumen.n.girado, "entrega", "entregas")} />
                </div>
                <ul className="divide-y divide-white/10 border-y border-white/10 self-start">
                  {girados.slice(0, 6).map((pago) => (
                    <li key={pago.entrega.id}>
                      <Link
                        href={`/emergencias/${pago.emergencia}/pagos/${pago.entrega.folio}`}
                        className="group grid grid-cols-[4.5rem_minmax(0,1fr)_auto_auto] items-center gap-x-5 py-5 transition-colors hover:bg-white/5 md:px-3"
                      >
                        <span className="num text-[14px] text-white/50">{pago.entrega.paid ? dateTiny(pago.entrega.paid) : ""}</span>
                        <span className="min-w-0">
                          <span className="block truncate text-[16px] font-semibold text-white">
                            {pago.asignacion.title}
                            <span className="font-normal text-white/55">, entrega {pago.entrega.n}</span>
                          </span>
                          <span className="num block text-[13.5px] text-white/45">{pago.entrega.folio}</span>
                        </span>
                        <span className="num font-display text-[19px] font-semibold tracking-[-0.02em] text-white">{money(pago.entrega.amount)}</span>
                        <ArrowUpRight className="size-4 text-white/35 transition-colors group-hover:text-white" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </Franja>
          ) : null}
        </>
      )}
    </div>
  );
}

/* ---------- Sin inscripción ---------- */

const REVISIONES = [
  { sello: "RUES", title: "Que tu empresa existe y está activa", text: "Tu matrícula y la fecha en que se constituyó. Si nació después del desastre, la revisa una persona." },
  { sello: "DIAN", title: "Que estás al día y sin sanciones", text: "Tu RUT, y que no tengas multas ni fallos en la Procuraduría ni en la Contraloría." },
  { sello: "Jev", title: "Que lo que vendes tiene que ver con lo que haces", text: "Jev compara lo que dices vender con la actividad de tu RUT y lo dice en un porcentaje. En esta demo es una comparación de palabras, no un modelo de IA." },
];

/** La portada de una empresa que aún no se inscribe: qué se revisa y la regla del tiempo. */
function Portada() {
  const { emergencia, view } = useProveedor();
  const tramo = tramoDe({ founded: "2000-01-01", registered: HOY }, emergencia.start);
  return (
    <div>
      <PageIntro
        title="Inscribe tu empresa y véndele a la emergencia"
        lead="Con tu NIT revisamos tu empresa en segundos. Si pasa, te postulas a lo que compra la emergencia y aquí ves cuándo te pagan."
      >
        <div className="flex flex-wrap gap-3">
          <Link href="/proveedor/empresa" className={button({ size: "lg" })}>
            Inscribir mi empresa
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
          <Link href="/proveedor/convocatorias" className={button({ variant: "ghost", size: "lg" })}>
            Ver qué se está comprando
          </Link>
        </div>
      </PageIntro>

      <Franja tono="blanco" id="revisiones">
        <Encabezado id="revisiones" title="Lo que revisamos antes de dejarte vender" lead="Cada revisión deja su sello en tu expediente. En esta demo las consultas son simuladas." />
        <ol className="grid border-t border-linea lg:grid-cols-3">
          {REVISIONES.map((item, index) => (
            <li key={item.sello} className={`flex flex-col pt-10 pb-2 lg:pr-10 ${index > 0 ? "border-t border-linea lg:border-t-0 lg:border-l lg:pl-10" : ""}`}>
              <Sello state="girada" still size="lg" rotate={index % 2 ? 4 : -5} className="self-start">
                {item.sello}
              </Sello>
              <h3 className="mt-8 font-display text-[22px] leading-[1.15] font-semibold tracking-[-0.022em] text-tinta">{item.title}</h3>
              <p className="mt-3 text-[16px] leading-relaxed text-niebla">{item.text}</p>
            </li>
          ))}
        </ol>
      </Franja>

      <Franja tono="piedra" id="regla" ultima>
        <Encabezado
          id="regla"
          title="Tu tope depende de cuándo te inscribes"
          lead={`Quien llega temprano puede vender más. Hoy es el día ${view.day} de esta emergencia: si te inscribes hoy, quedas en el tramo resaltado.`}
        />
        <ReglaDelTiempo emergencia={emergencia} tramo={tramo} marca={`Si te inscribes hoy, día ${view.day}`} track="bg-white" />
      </Franja>
    </div>
  );
}
