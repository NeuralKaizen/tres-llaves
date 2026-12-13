"use client";

import { useInView } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Foto } from "@/components/base/foto";
import { StateIcon } from "@/components/base/llaves";
import { useDemo } from "@/lib/demo";
import { dateShort, money, number, pesos } from "@/lib/llaves";
import { ejemplosDeFactura, facturaDe, revisarPorParte, type EjemploFactura, type ParteFactura } from "@/lib/proveedor/facturas";
import { worst } from "@/lib/revisiones";
import { allPagos } from "@/lib/vista";

import { Llave } from "./llave";

/** El pago de la demo que espera su factura: los tres ejemplos están hechos para él. */
const FOLIO = "TL-TER-0121";
/** Lo que tarda la revisión en pasar de una parte de la factura a la siguiente. */
const PASO_MS = 520;

const PESTANA: Record<EjemploFactura["id"], string> = { correcta: "Una factura en regla", repetida: "Una factura ya cobrada", sobrecosto: "Una que cobra de más" };

/**
 * La llave de Datos, para girarla: se elige una de las tres facturas de ejemplo y la plataforma la revisa parte por
 * parte con las mismas reglas que usa al recibir una factura (`revisarPorParte`). La parte que se revisa se marca en
 * el papel.
 */
export function LlaveDatos() {
  const demo = useDemo();
  const pagos = useMemo(() => allPagos(demo), [demo]);
  const pago = pagos.find((item) => item.entrega.folio === FOLIO) ?? pagos.find((item) => !item.entrega.invoice && item.keys.datos.state !== "girada");
  const provider = pago?.provider;
  const ejemplos = useMemo(() => (pago ? ejemplosDeFactura(pago, provider, pagos) : []), [pago, provider, pagos]);

  const [elegido, setElegido] = useState<EjemploFactura["id"]>("repetida");
  // Cuántas revisiones ya pasó la lupa. Arranca al elegir una factura.
  const [paso, setPaso] = useState(0);
  const ejemplo = ejemplos.find((item) => item.id === elegido) ?? ejemplos[0];
  const revisiones = useMemo(() => (pago && ejemplo ? revisarPorParte(ejemplo.input, pago, provider, pagos) : []), [pago, ejemplo, provider, pagos]);

  // La revisión arranca cuando la factura se ve en pantalla, no antes
  const marco = useRef<HTMLDivElement>(null);
  const visible = useInView(marco, { once: true, margin: "-25% 0px -25% 0px" });
  useEffect(() => {
    if (!visible || paso >= revisiones.length) return;
    const timer = window.setTimeout(() => setPaso(paso + 1), PASO_MS);
    return () => window.clearTimeout(timer);
  }, [visible, paso, revisiones.length]);

  if (!pago || !ejemplo) return null;
  const factura = facturaDe(ejemplo.input);
  const enRevision: ParteFactura | undefined = revisiones[paso]?.part;
  const hechas = revisiones.slice(0, paso);
  const terminado = paso >= revisiones.length;
  const veredicto = worst(revisiones.map((item) => item.check));
  const frena = revisiones.find((item) => item.check.state === "frenada");

  const parte = (id: ParteFactura) => {
    const revisada = hechas.find((item) => item.part === id);
    if (enRevision === id) return "bg-maiz-100 ring-2 ring-maiz-400";
    if (revisada?.check.state === "frenada") return "bg-alerta-50 ring-2 ring-alerta/60";
    return "ring-0";
  };

  return (
    <Llave
      id="llave-datos"
      tono="piedra"
      nombre="Datos"
      quien="La giran la DIAN y la plataforma"
      texto="Quien factura está validado, la factura existe en la DIAN, nadie la ha cobrado antes y cobra lo que se pactó al asignar, ni un peso más. Elige una factura y mira cómo se revisa."
    >
      <div role="tablist" aria-label="Facturas de ejemplo" className="flex flex-wrap gap-2">
        {ejemplos.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={item.id === elegido}
            onClick={() => {
              setElegido(item.id);
              setPaso(0);
            }}
            className={`h-11 rounded-full px-5 text-[15px] font-semibold transition-colors ${item.id === elegido ? "bg-tinta text-white" : "bg-white text-tinta hover:bg-linea"}`}
          >
            {PESTANA[item.id]}
          </button>
        ))}
      </div>

      {/* La factura sobre la mesa donde se revisa: una foto real de dos personas revisando la lista entre cajas */}
      <div
        ref={marco}
        className="relative isolate mt-10 grid items-start gap-10 overflow-hidden rounded-[36px] bg-noche p-6 pb-12 md:p-10 md:pb-14 lg:grid-cols-[minmax(0,27rem)_minmax(0,1fr)] lg:gap-12 lg:p-14 lg:pb-16"
      >
        <Foto id="oficina" sizes="(min-width: 1280px) 1280px, 100vw" className="-z-10" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-black/45" />
        <article
          aria-label={`Factura ${factura.number}`}
          className="rounded-[6px] bg-white p-8 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.7)] lg:-rotate-[1.5deg]"
        >
          <div className={`-mx-3 rounded-xl px-3 py-2 transition-[background-color,box-shadow] duration-300 ${parte("emisor")}`}>
            <p className="text-[13px] text-niebla">Factura electrónica de venta</p>
            <p className="mt-1 font-display text-[20px] leading-tight font-semibold tracking-[-0.02em] text-tinta">{provider?.name}</p>
            <p className="num text-[14px] text-niebla">NIT {provider?.nit}</p>
          </div>
          <div className={`-mx-3 mt-3 flex justify-between gap-4 rounded-xl px-3 py-2 transition-[background-color,box-shadow] duration-300 ${parte("numero")}`}>
            <span className="text-[14px] text-niebla">Número y fecha</span>
            <span className="num text-[15px] font-semibold text-tinta">
              {factura.number}, {dateShort(factura.date)}
            </span>
          </div>
          <div className={`-mx-3 mt-1 rounded-xl px-3 py-2 transition-[background-color,box-shadow] duration-300 ${parte("cufe")}`}>
            <span className="text-[14px] text-niebla">CUFE</span>
            <p className="mt-0.5 font-mono text-[11.5px] leading-snug break-all text-niebla">{factura.cufe.slice(0, 48)}…</p>
          </div>
          <div className="mt-5 border-t border-dashed border-linea pt-4">
            <p className="text-[15px] font-medium text-tinta">{pago.asignacion.item}</p>
            <div className={`-mx-3 mt-2 flex justify-between gap-4 rounded-xl px-3 py-2 transition-[background-color,box-shadow] duration-300 ${parte("cantidad")}`}>
              <span className="text-[14px] text-niebla">Cantidad</span>
              <span className="num text-[15px] text-tinta">{number(ejemplo.input.qty)}</span>
            </div>
            <div className={`-mx-3 flex justify-between gap-4 rounded-xl px-3 py-2 transition-[background-color,box-shadow] duration-300 ${parte("precio")}`}>
              <span className="text-[14px] text-niebla">Precio por unidad</span>
              <span className="num text-[15px] text-tinta">{pesos(ejemplo.input.unitPrice)}</span>
            </div>
          </div>
          <div className="mt-4 flex items-baseline justify-between border-t border-linea pt-4">
            <span className="text-[15px] font-semibold text-tinta">Total</span>
            <span className="num font-display text-[26px] font-semibold tracking-[-0.03em] text-tinta">{money(factura.total)}</span>
          </div>
        </article>

        <div className="rounded-[28px] bg-white p-6 md:p-8">
          <ol className="divide-y divide-linea" aria-live="polite">
            {revisiones.map((item, index) => {
              const hecha = index < paso;
              return (
                <li key={item.part} className={`grid grid-cols-[2rem_minmax(0,1fr)] gap-4 py-4 transition-opacity duration-300 ${hecha ? "opacity-100" : "opacity-35"}`}>
                  {hecha ? <StateIcon state={item.check.state} className="size-7" /> : <span className="size-7 rounded-full ring-1 ring-linea" aria-hidden />}
                  <div>
                    <p className="text-[16px] leading-snug text-tinta">{hecha ? item.check.text : "…"}</p>
                    {hecha && item.check.source ? <p className="mt-0.5 text-[13px] text-niebla">{item.check.source}</p> : null}
                  </div>
                </li>
              );
            })}
          </ol>
          <div className={`mt-2 flex items-start gap-4 border-t border-linea pt-6 transition-opacity duration-300 ${terminado ? "opacity-100" : "opacity-0"}`} aria-hidden={!terminado}>
            <StateIcon state={veredicto} className="size-11" />
            <div>
              <p className="font-display text-[26px] leading-tight font-semibold tracking-[-0.03em] text-tinta">
                {veredicto === "girada" ? "La llave de Datos gira" : "La llave de Datos no gira"}
              </p>
              <p className="mt-1.5 max-w-[34rem] text-[15.5px] leading-snug text-niebla">
                {veredicto === "girada"
                  ? `El pago ${pago.entrega.folio} sigue su camino: falta que la junta de ${pago.municipio?.name ?? "la comunidad"} confirme lo que llegó.`
                  : `${frena?.check.text}. El pago se queda en la caja y la alerta le llega a coordinación.`}
              </p>
            </div>
          </div>
        </div>
      </div>
    </Llave>
  );
}
