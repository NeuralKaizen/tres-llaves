"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { KeyRow } from "@/components/base/llaves";
import { Empty, PageIntro } from "@/components/base/seccion";
import { money } from "@/lib/llaves";
import { esperaFactura, estadoDe, misPagos, motivoFrenado } from "@/lib/proveedor/panel";
import { button, card, rows } from "@/lib/ui";
import type { Pago } from "@/lib/vista";

import { Encabezado, Franja } from "./capitulo";
import { SinInscripcion, useProveedor } from "./comun";
import { EntregaFila, EntregaFilaHead } from "./entrega-fila";
import { FacturaEntrega } from "./factura";

const ORDEN = { espera: 0, frenada: 1, pagada: 2 } as const;

/** Entregas y facturas: lo que falta para cobrar cada entrega, la factura que te toca subir y lo que se frenó. */
export function ProveedorEntregas() {
  const { nit, provider, view, todos } = useProveedor();
  const params = useSearchParams();
  const focus = params.get("pago");
  // Las facturas que se enviaron en esta visita siguen a la vista para mostrar qué pasó con ellas.
  const [enviadas, setEnviadas] = useState<string[]>([]);

  useEffect(() => {
    if (focus) document.getElementById(`factura-${focus}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [focus]);

  if (!nit || !provider) {
    return (
      <div>
        <PageIntro title="Lo que falta para cobrar cada entrega" lead="Aquí ves tus entregas, subes cada factura y sabes cuándo te pagan." />
        <SinInscripcion title="Inscribe tu empresa para vender" siguiente="/proveedor/entregas">
          Cuando te asignen una convocatoria, tus entregas aparecen aquí con sus tres llaves.
        </SinInscripcion>
      </div>
    );
  }

  const pagos = misPagos(view, nit);
  const facturas = pagos.filter((pago) => esperaFactura(pago) || enviadas.includes(pago.entrega.id));
  const frenadas = pagos.filter((pago) => pago.phase === "frenada" && !pago.rejected && !enviadas.includes(pago.entrega.id));
  const todas = [...pagos].sort(
    (a, b) => ORDEN[a.phase] - ORDEN[b.phase] || (b.entrega.paid ?? b.asignacion.date).localeCompare(a.entrega.paid ?? a.asignacion.date),
  );
  const pendientes = pagos.filter(esperaFactura).length;

  return (
    <div>
      <PageIntro
        title="Lo que falta para cobrar cada entrega"
        lead="Cada entrega se gira cuando giran sus tres llaves: el cupo lo firma quien compra, los datos salen de tu factura y el recibido lo confirma la junta que la recibe."
      />

      {facturas.length > 0 ? (
        <Franja tono="blanco" id="factura">
          <Encabezado
            id="factura"
            title={pendientes === 0 ? "Tu factura ya está en la plataforma" : pendientes === 1 ? "Sube la factura de esta entrega" : `Sube la factura de ${pendientes} entregas`}
            lead="La llave de Datos es la tuya: gira cuando la factura es válida, nadie la ha cobrado y el precio cuadra. La revisamos antes de que la envíes."
          />
          <div className="space-y-20">
            {facturas.map((pago) => (
              <FacturaEntrega
                key={pago.entrega.id}
                pago={pago}
                provider={provider}
                todos={todos}
                sent={enviadas.includes(pago.entrega.id)}
                onSent={() => setEnviadas((current) => [...current, pago.entrega.id])}
                focus={focus === pago.entrega.folio}
              />
            ))}
          </div>
        </Franja>
      ) : null}

      {frenadas.length > 0 ? (
        <Franja tono="noche" id="frenadas">
          <Encabezado
            id="frenadas"
            dark
            title={frenadas.length === 1 ? "Una entrega frenada" : `${frenadas.length} entregas frenadas`}
            lead="Una regla las detuvo antes de pagarse. No tienes que hacer nada: coordinación las revisa y decide si las libera."
          />
          <div className="grid gap-5 md:grid-cols-2">
            {frenadas.map((pago) => (
              <Frenada key={pago.entrega.id} pago={pago} todos={todos} />
            ))}
          </div>
        </Franja>
      ) : null}

      <Franja tono="piedra" id="todas" ultima>
        <Encabezado
          id="todas"
          title="Todas tus entregas"
          lead="Cada una con su folio común, el mismo que ven quien compra, la junta y cualquier persona en la página pública."
        />
        {todas.length ? (
          <>
            <EntregaFilaHead />
            <ul className={rows}>
              {todas.map((pago) => (
                <EntregaFila key={pago.entrega.id} pago={pago} estado={estadoDe(pago, todos)} />
              ))}
            </ul>
          </>
        ) : (
          <Empty
            title="Todavía no tienes entregas en esta emergencia"
            action={
              <Link href="/proveedor/convocatorias" className={button({ variant: "secondary" })}>
                Ver las convocatorias abiertas
              </Link>
            }
          >
            Cuando quien compra te asigne una convocatoria, aquí aparecen tus entregas y la factura que te toca subir.
          </Empty>
        )}
      </Franja>
    </div>
  );
}

/** Una entrega frenada: cuánto, qué la frenó en palabras y qué sigue. */
function Frenada({ pago, todos }: { pago: Pago; todos: Pago[] }) {
  const estado = estadoDe(pago, todos);
  const motivo = motivoFrenado(pago, todos);
  return (
    <Link href={`/emergencias/${pago.emergencia}/pagos/${pago.entrega.folio}`} className={`${card} group flex h-full flex-col p-7 transition-transform duration-300 hover:-translate-y-1`}>
      <div className="flex items-start justify-between gap-4">
        <span className="num text-[13px] font-medium text-niebla">{pago.entrega.folio}</span>
        <ArrowUpRight className="size-5 text-humo transition-colors group-hover:text-tinta" aria-hidden />
      </div>
      <p className="mt-5 num font-display text-[34px] leading-none font-semibold tracking-[-0.035em] text-tinta">{money(pago.entrega.amount)}</p>
      <p className="mt-2 text-[15px] text-niebla">
        {pago.asignacion.title}, entrega {pago.entrega.n}
      </p>
      <div className="mt-6 border-l-2 border-alerta pl-4">
        <p className="text-[13px] font-semibold text-alerta">Qué la frenó</p>
        <p className="mt-1.5 text-[16px] leading-snug text-tinta">{motivo.charAt(0).toUpperCase() + motivo.slice(1)}</p>
      </div>
      <div className="mt-5 flex-1 pl-[18px]">
        <p className="text-[13px] font-semibold text-tinta">Qué sigue</p>
        <p className="mt-1.5 text-[15px] leading-snug text-niebla">{estado.next}</p>
      </div>
      <div className="mt-7 border-t border-linea pt-5">
        <KeyRow keys={pago.keys} />
      </div>
    </Link>
  );
}
