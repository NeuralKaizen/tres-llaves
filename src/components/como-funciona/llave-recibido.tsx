"use client";

import { ArrowUpRight, Check } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { StateIcon } from "@/components/base/llaves";
import { useDemo } from "@/lib/demo";
import { money, number } from "@/lib/llaves";
import { allPagos } from "@/lib/vista";

import { Llave } from "./llave";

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
    <Llave
      id="llave-recibido"
      tono="blanco"
      nombre="Recibido"
      quien="La gira la junta de acción comunal"
      texto="Quien recibe confirma con un código que le llega por SMS: lo que llegó de una entrega, o que ve hecha cada parte de una obra. Si dice que llegó menos, el pago se frena y solo se gira lo que llegó."
    >
      <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-20">
        <div className="mx-auto w-full max-w-[20rem] rounded-[44px] bg-tinta p-3 shadow-[0_40px_80px_-40px_rgba(23,33,31,0.6)]">
          <div className="min-h-[32rem] rounded-[34px] bg-papel px-5 pt-10 pb-6">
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

        <div aria-live="polite">
          {respuesta === null ? (
            <p className="max-w-[30rem] text-[18px] leading-relaxed text-niebla">
              La entrega de {pago.asignacion.item.toLowerCase()} para {lugar} ya tiene cupo y factura. Solo falta lo que diga la junta. Responde en el celular.
            </p>
          ) : (
            <div>
              <StateIcon state={respuesta === "todo" ? "girada" : "frenada"} className="size-12" />
              <p className="mt-5 font-display text-[clamp(2rem,3vw,2.8rem)] leading-[1.02] font-semibold tracking-[-0.04em] text-tinta">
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
    </Llave>
  );
}
