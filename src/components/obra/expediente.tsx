"use client";

// El expediente del contrato: todo lo que se firmó antes de empezar y todo lo que la obra va dejando, en orden.
// Lo ven igual el contratista, la interventoría y la entidad que contrata: nadie trabaja con una copia distinta.

import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

import { dateShort, money, number, pesos } from "@/lib/llaves";
import type { ObraVista } from "@/lib/obras/calculo";
import { chip, rows, type Tone } from "@/lib/ui";

interface Fila {
  id: string;
  fecha: string;
  name: string;
  por: string;
  resumen: string;
  estado?: { label: string; tone: Tone };
  extra?: ReactNode;
}

/** El presupuesto pactado: cantidad, precio y valor de cada hito, como quedó en el contrato. */
function Presupuesto({ vista }: { vista: ObraVista }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[34rem] text-left text-[14px]">
        <thead>
          <tr className="border-b border-linea text-niebla">
            <th className="py-2 pr-4 font-medium">Hito</th>
            <th className="py-2 pr-4 text-right font-medium">Cantidad</th>
            <th className="py-2 pr-4 text-right font-medium">Precio pactado</th>
            <th className="py-2 text-right font-medium">Valor</th>
          </tr>
        </thead>
        <tbody>
          {vista.hitos.map((hito) => (
            <tr key={hito.id} className="border-b border-linea/60">
              <td className="py-2.5 pr-4 text-tinta">{hito.name}</td>
              <td className="num py-2.5 pr-4 text-right text-niebla">
                {number(hito.qty)} {hito.unit}
              </td>
              <td className="num py-2.5 pr-4 text-right text-niebla">{pesos(hito.precio)}</td>
              <td className="num py-2.5 text-right text-tinta">{money(hito.valor)}</td>
            </tr>
          ))}
          <tr>
            <td className="py-2.5 pr-4 font-semibold text-tinta" colSpan={3}>
              Total del contrato
            </td>
            <td className="num py-2.5 text-right font-semibold text-tinta">{money(vista.obra.valor)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function Lista({ filas }: { filas: Fila[] }) {
  return (
    <ul className={rows}>
      {filas.map((fila) => (
        <li key={fila.id}>
          <details className="group">
            <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 py-5 sm:grid-cols-[7rem_minmax(0,1fr)_auto_auto] [&::-webkit-details-marker]:hidden">
              <span className="num col-span-2 text-[14px] text-niebla sm:col-span-1">{dateShort(fila.fecha)}</span>
              <span className="min-w-0">
                <span className="block text-[16.5px] font-semibold text-tinta">{fila.name}</span>
                <span className="mt-0.5 block text-[13.5px] leading-snug text-niebla">{fila.por}</span>
              </span>
              {fila.estado ? <span className={`${chip(fila.estado.tone)} hidden sm:inline-flex`}>{fila.estado.label}</span> : <span className="hidden sm:block" />}
              <ChevronDown className="size-5 text-niebla transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <div className="pb-6 sm:pl-[8.5rem]">
              {fila.estado ? <span className={`${chip(fila.estado.tone)} mb-3 sm:hidden`}>{fila.estado.label}</span> : null}
              <p className="max-w-[46rem] text-[15px] leading-snug text-niebla">{fila.resumen}</p>
              {fila.extra}
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}

/** Los documentos del contrato, en dos tiempos: lo que se firmó antes de empezar y lo que deja la obra. */
export function Expediente({ vista }: { vista: ObraVista }) {
  const { obra } = vista;
  const firmado: Tone = "ok";

  const antes: Fila[] = obra.documentos.map((doc) => ({
    id: doc.id,
    fecha: doc.fecha,
    name: doc.name,
    por: doc.por,
    resumen: doc.resumen,
    estado: { label: "Firmado", tone: firmado },
    extra: doc.tabla === "presupuesto" ? <Presupuesto vista={vista} /> : undefined,
  }));

  const confirmados = vista.reportes.filter((item) => item.estado === "confirmado").length;
  const noCoinciden = vista.reportes.filter((item) => item.estado === "no-coincide").length;
  const bitacora: Fila = {
      id: "bitacora",
      fecha: vista.reportes[0]?.fecha ?? obra.inicio,
      name: "Bitácora diaria de obra",
      por: obra.contratistaName,
      resumen: `${vista.reportes.length} reportes desde el ${dateShort(obra.inicio)}: ${confirmados} confirmados en el sitio, ${vista.pendientes.length} por confirmar${noCoinciden ? ` y ${noCoinciden} que no ${noCoinciden === 1 ? "coincidió" : "coincidieron"}` : ""}. ${vista.sinReporte} días hábiles sin reporte.`,
      estado: { label: "Al día de hoy", tone: "neutral" },
    };
  const durante: Fila[] = [
    bitacora,
    ...vista.hitos.flatMap((hito): Fila[] => {
      const filas: Fila[] = [];
      if (hito.acta) {
        filas.push({
          id: hito.acta.id,
          fecha: hito.acta.fecha,
          name: `Acta parcial de obra ${hito.acta.numero}: ${hito.name}`,
          por: `Aprobada por ${hito.acta.por}`,
          resumen: `Recibe lo confirmado en el sitio: ${number(hito.acta.cantidad)} ${hito.unit}, a ${pesos(hito.precio)} por ${hito.unitOne ?? hito.unit}, el precio pactado: ${money(hito.acta.valor)}. Con esta acta el contratista presenta la factura.`,
          estado: { label: "Aprobada", tone: "ok" },
        });
      }
      if (hito.acta && hito.factura) {
        const pagada = hito.estado === "girado";
        filas.push({
          id: hito.factura.id,
          fecha: hito.factura.fecha,
          name: `Factura ${hito.factura.numero}`,
          por: obra.contratistaName,
          resumen: pagada
            ? `Cobra ${money(hito.factura.valor)} con el acta parcial ${hito.acta.numero}. Es igual al acta: el pago salió el ${dateShort(hito.factura.fecha)}.`
            : `Cobra ${money(hito.factura.valor)} con el acta parcial ${hito.acta.numero}, que es por ${money(hito.acta.valor)}. No es igual al acta: no se gira.`,
          estado: pagada ? { label: "Pagada", tone: "ok" } : { label: "Frenada", tone: "alerta" },
        });
      }
      return filas;
    }),
  ].sort((a, b) => (a.id === "bitacora" ? -1 : b.id === "bitacora" ? 1 : a.fecha.localeCompare(b.fecha)));

  return (
    <div className="grid gap-12">
      {/* min-w-0: sin esto la tabla del presupuesto ensancha la página en celular en vez de desplazarse sola. */}
      <div className="min-w-0">
        <h3 className="mb-4 text-[15px] font-semibold text-tinta">Antes de empezar</h3>
        <Lista filas={antes} />
      </div>
      <div className="min-w-0">
        <h3 className="mb-4 text-[15px] font-semibold text-tinta">Lo que va dejando la obra</h3>
        <Lista filas={durante} />
      </div>
      <p className="max-w-[46rem] text-[13.5px] leading-relaxed text-niebla">
        El contratista, la interventoría y {obra.contratante} ven este mismo expediente. Es un contrato de ejemplo: cada documento muestra sus datos, y en la plataforma real aquí
        iría el archivo firmado.
      </p>
    </div>
  );
}
