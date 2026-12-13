"use client";

import { ArrowUpRight, Check } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Foto } from "@/components/base/foto";
import { StateIcon } from "@/components/base/llaves";
import { useDemo } from "@/lib/demo";
import { money, number } from "@/lib/llaves";
import { container } from "@/lib/ui";
import { allPagos } from "@/lib/vista";

import { NombreLlave } from "./llave";

/** La entrega de la demo que espera a su junta: agua para Tadó. */
const FOLIO = "TL-TER-0103";
/** En la prueba, «llegaron menos» son tres de cada cuatro. */
const PARTE = 0.75;

type Respuesta = "todo" | "menos" | null;

/**
 * La llave de Recibido, para girarla: el SMS que le llega a la junta y su respuesta en el celular. Se ve qué se gira
 * en cada caso. No guarda nada; para confirmar de verdad, el enlace lleva a /confirmar con el mismo código.
 */
export function LlaveRecibido() {
  const demo = useDemo();
  const pagos = useMemo(() => allPagos(demo), [demo]);
  const pago = pagos.find((item) => item.entrega.folio === FOLIO) ?? pagos.find((item) => item.entrega.code && !item.entrega.received && !item.rejected);
  const [respuesta, setRespuesta] = useState<Respuesta>(null);
  if (!pago) return null;

  const { qty } = pago.entrega;
  const precio = pago.asignacion.unitPrice;
  const llegaron = Math.round((qty * PARTE) / 100) * 100;
  const total = (qty * precio) / 1e6;
  const parcial = (llegaron * precio) / 1e6;
  const lugar = pago.municipio?.name ?? "tu comunidad";
  const unidad = pago.asignacion.unit;

  return (
    <section id="llave-recibido" aria-labelledby="llave-recibido-titulo" className="scroll-mt-24 bg-white">
      <div className={`${container} grid gap-12 py-24 lg:grid-cols-2 lg:gap-0 lg:py-32`}>
        {/* La foto de una mesa de registro real, y encima el celular de la junta */}
        <div className="relative">
          <div className="relative isolate flex h-[min(92svh,46rem)] flex-col overflow-hidden rounded-[36px] bg-noche p-8 md:p-10">
            <Foto id="comunidad-2" sizes="(min-width: 1024px) 50vw, 100vw" className="-z-10" />
            <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-black/75 via-black/15 to-black/30" />
            <NombreLlave id="llave-recibido" nombre="Recibido" quien="La gira la junta de acción comunal" claro />
          </div>
          <div className="relative z-10 mx-auto -mt-28 w-full max-w-[19rem] rounded-[44px] bg-tinta p-3 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.65)] lg:absolute lg:top-1/2 lg:right-0 lg:mt-0 lg:translate-x-1/2 lg:-translate-y-[42%]">
          <div className="min-h-[30rem] rounded-[34px] bg-papel px-5 pt-10 pb-6">
            <p className="text-center text-[12px] text-niebla">Mensajes</p>
            <div className="mt-5 max-w-[92%] rounded-[20px] rounded-bl-md bg-white px-4 py-3 text-[14.5px] leading-snug text-tinta shadow-sm">
              Tres Llaves: salió la entrega {pago.entrega.folio} para {lugar}, {number(qty)} {unidad}. Cuando llegue, confírmala con el código{" "}
              <span className="num font-semibold">{pago.entrega.code}</span>.
            </div>

            <div className="mt-8">
              {respuesta === null ? (
                <>
                  <p className="font-display text-[19px] leading-tight font-semibold tracking-[-0.02em] text-tinta">¿Llegaron los {number(qty)}?</p>
                  <div className="mt-4 grid gap-2.5">
                    <button type="button" onClick={() => setRespuesta("todo")} className="flex h-12 items-center justify-center gap-2 rounded-full bg-bosque-700 text-[15px] font-semibold text-white transition-colors hover:bg-bosque-800">
                      <Check className="size-4" aria-hidden />
                      Sí, llegó todo
                    </button>
                    <button type="button" onClick={() => setRespuesta("menos")} className="h-12 rounded-full bg-white text-[15px] font-semibold text-tinta ring-1 ring-linea transition-colors hover:bg-piedra">
                      Llegaron {number(llegaron)}
                    </button>
                  </div>
                </>
              ) : (
                <div className="ml-auto max-w-[80%] rounded-[20px] rounded-br-md bg-bosque-700 px-4 py-3 text-[14.5px] leading-snug text-white">
                  {respuesta === "todo" ? `Llegaron los ${number(qty)}.` : `Llegaron ${number(llegaron)} de ${number(qty)}.`}
                </div>
              )}
            </div>
          </div>
          </div>
        </div>

        <div aria-live="polite" className="lg:pt-2 lg:pl-[12.5rem]">
          <p className="max-w-[30rem] text-[clamp(1.05rem,1.35vw,1.2rem)] leading-[1.55] text-niebla">
            Quien recibe confirma con un código que le llega por SMS: lo que llegó de una entrega, o que ve hecha cada parte de una obra. Si dice que llegó
            menos, el pago se frena y solo se gira lo que llegó.
          </p>
          <div className="mt-10 border-t border-linea pt-10">
          {respuesta === null ? (
            <p className="max-w-[30rem] text-[18px] leading-relaxed text-niebla">
              La entrega de {pago.asignacion.item.toLowerCase()} para {lugar} ya tiene cupo y factura. Solo falta lo que diga la junta. Responde en el celular.
            </p>
          ) : (
            <div>
              <StateIcon state={respuesta === "todo" ? "girada" : "frenada"} className="size-12" />
              <p className="mt-5 font-display text-[clamp(1.8rem,2.3vw,2.3rem)] leading-[1.05] font-semibold tracking-[-0.04em] text-tinta">
                {respuesta === "todo" ? `Giran las tres llaves: salen ${money(total)}` : `Se frena: si coordinación lo libera, salen ${money(parcial)} de ${money(total)}`}
              </p>
              <p className="mt-4 max-w-[34rem] text-[16.5px] leading-relaxed text-niebla">
                {respuesta === "todo"
                  ? `Antes de que salga la plata, la plataforma vuelve a revisar la factura en la DIAN. Después el giro queda sellado en la bitácora.`
                  : `Se gira solo lo que llegó: ${number(llegaron)} ${unidad} a lo pactado. Los ${money(total - parcial)} de la diferencia se quedan en la caja y lo que reportó la junta queda en la bitácora.`}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => setRespuesta(null)} className="h-11 rounded-full px-5 text-[15px] font-semibold text-tinta ring-1 ring-linea transition-colors hover:bg-piedra">
                  Responder otra vez
                </button>
                <Link href={`/confirmar?codigo=${pago.entrega.code}`} className="group inline-flex h-11 items-center gap-2 rounded-full bg-tinta px-5 text-[15px] font-semibold text-white transition-colors hover:bg-black">
                  Confirmar de verdad con el código {pago.entrega.code}
                  <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
                </Link>
              </div>
            </div>
          )}
          </div>
        </div>
      </div>
    </section>
  );
}
