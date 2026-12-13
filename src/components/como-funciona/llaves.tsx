"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { reasonOf } from "@/components/emergencia/pago-frenado";
import { CountUp, WordReveal } from "@/components/motion/reveal";
import { EMERGENCIAS } from "@/lib/datos";
import { useDemo } from "@/lib/demo";
import { money, rubroName } from "@/lib/llaves";
import { container } from "@/lib/ui";
import { vistaOf } from "@/lib/vista";

interface Caso {
  href: string;
  title: string;
  text: string;
}

interface Llave {
  name: string;
  who: string;
  checks: string;
  caso: Caso | null;
}

/** Las tres llaves, una por columna, cada una con un caso real en que frenó plata antes de salir. */
export function LlavesSeccion() {
  const demo = useDemo();
  const views = EMERGENCIAS.map((emergencia) => vistaOf(emergencia.id, demo));
  const terremoto = views[0];
  const stopped = views.reduce((total, view) => total + view.totales.frenado + view.totales.rechazado, 0);

  const blocked = terremoto.convocatorias.find(
    (convocatoria) => convocatoria.status === "abierta" && terremoto.rubros.find((rubro) => rubro.id === convocatoria.rubro)?.blocked,
  );
  const byFolio = (folio: string): Caso | null => {
    const pago = terremoto.pagos.find((item) => item.entrega.folio === folio);
    const reason = pago ? reasonOf(pago) : null;
    if (!pago || !reason) return null;
    return { href: `/emergencias/${pago.emergencia}/pagos/${folio}`, title: `Frenó ${money(pago.entrega.amount)} en ${folio}`, text: reason.text };
  };

  const llaves: Llave[] = [
    {
      name: "Cupo",
      who: "La gira quien compra",
      checks: "El rubro tiene tope libre. Cada rubro recibe su porcentaje de todo lo comprometido; si se llena, nadie compra más en él hasta que entre plata o cambie el reparto.",
      caso: blocked
        ? {
            href: `/emergencias/${terremoto.emergencia.id}/convocatorias`,
            title: `Detuvo una compra de ${money(blocked.estimate)}`,
            text: `${blocked.item} para ${blocked.necesidadVista?.municipioName ?? "el municipio"}: ${rubroName(blocked.rubro ?? "albergue").toLowerCase()} no tiene cupo libre.`,
          }
        : null,
    },
    {
      name: "Datos",
      who: "La giran la DIAN y la plataforma",
      checks: "La factura existe en la DIAN, no se cobró antes en otro pago y cobra el precio pactado al asignar. El precio se compara con el mercado antes, en la mesa de ofertas.",
      caso: byFolio("TL-TER-0110"),
    },
    {
      name: "Recibido",
      who: "La gira la junta de acción comunal",
      checks: "Quien recibe confirma con un código de seis números que le llega por SMS: lo que llegó de una entrega, o que ve hecha cada parte de una obra. Si dice que no, el pago se frena y lo decide una persona.",
      caso: byFolio("TL-TER-0134"),
    },
  ];

  return (
    <section aria-labelledby="llaves-titulo" className="bg-white">
      <div className={`${container} py-28 lg:py-36`}>
        <div className="flex flex-wrap items-end justify-between gap-x-16 gap-y-10">
          <div className="max-w-[40rem]">
            <WordReveal
              id="llaves-titulo"
              text="Tres llaves que nadie gira solo"
              className="font-display text-[clamp(2.4rem,4.4vw,4rem)] leading-[1] font-semibold tracking-[-0.04em] text-tinta"
            />
            <p className="mt-5 text-[clamp(1.05rem,1.35vw,1.25rem)] leading-[1.55] text-niebla">
              Si una llave no gira, el pago espera o se frena, y la plata no sale de la caja. Estos son casos de la demo.
            </p>
          </div>
          <div>
            <p className="text-[14px] font-medium text-niebla">Frenado antes de salir, en las tres emergencias</p>
            <p className="num mt-2 font-display text-[clamp(3.6rem,6vw,5.6rem)] leading-none font-semibold tracking-[-0.05em] text-alerta">
              <CountUp value={stopped} format={money} />
            </p>
          </div>
        </div>

        <div className="mt-16 grid border-t border-linea lg:grid-cols-3">
          {llaves.map((llave, index) => (
            <article key={llave.name} className={`flex flex-col pt-10 pb-2 lg:pr-10 ${index > 0 ? "border-t border-linea lg:border-t-0 lg:border-l lg:pl-10" : ""}`}>
              <h3 className="font-display text-[clamp(2.8rem,4vw,3.8rem)] leading-none font-semibold tracking-[-0.045em] text-tinta">{llave.name}</h3>
              <p className="mt-3 text-[15px] font-medium text-niebla">{llave.who}</p>
              <p className="mt-6 flex-1 text-[16.5px] leading-relaxed text-tinta">{llave.checks}</p>
              {llave.caso ? (
                <Link href={llave.caso.href} className="group mt-8 block rounded-[20px] bg-alerta-50 p-5 transition-colors hover:bg-alerta-100">
                  <span className="flex items-center justify-between gap-3 text-[13.5px] font-semibold text-alerta">
                    {llave.caso.title}
                    <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
                  </span>
                  <span className="mt-2 block text-[15.5px] leading-snug text-tinta">{llave.caso.text}</span>
                </Link>
              ) : null}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
