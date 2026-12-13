"use client";

// Los pasos de la bitácora de obra, en su orden: el contratista reporta, la interventoría confirma (o dice que no
// coincide) y aprueba el acta parcial de cada hito, el contratista presenta la factura con el acta y, si es igual,
// sale el pago. La comunidad puede decir que algo no cuadra. Cada paso queda en la bitácora de la emergencia.

import { useMemo } from "react";

import { HOY } from "@/lib/datos";
import { nowIso, readDemo, update, useDemo } from "@/lib/demo";
import { dateShort, money, pesos } from "@/lib/llaves";

import { igualAlActa, vistaObra, type HitoVista, type ObraVista } from "./calculo";
import { OBRAS } from "./datos";
import type { Acta, FacturaObra, InformeInterventoria, Junta, Nota, Obra, ObrasDemo, Reporte, Revision } from "./tipos";

/** La obra con todo calculado, al día con lo que se hizo en la demo. */
export function useObra(id: string | undefined): ObraVista | undefined {
  const { obras } = useDemo();
  return useMemo(() => {
    const obra = OBRAS.find((item) => item.id === id);
    return obra ? vistaObra(obra, obras, HOY) : undefined;
  }, [id, obras]);
}

/** Todas las obras de una emergencia, calculadas: lo que ve quien coordina, que no contrata ni mide ninguna. */
export function useObras(emergencia: string): ObraVista[] {
  const { obras } = useDemo();
  return useMemo(() => OBRAS.filter((obra) => obra.emergencia === emergencia).map((obra) => vistaObra(obra, obras, HOY)), [emergencia, obras]);
}

const log = (obra: Obra, who: string, what: string) => ({ emergencia: obra.emergencia, at: nowIso(), who, what });

/** El reporte del día. Uno por día: el de hoy reemplaza al que hubiera. */
export function reportar(obra: Obra, reporte: Reporte, who: string) {
  const hito = obra.hitos.find((item) => item.id === reporte.hito);
  const what = reporte.trabajado
    ? `Reportó el ${dateShort(reporte.fecha)} en la obra ${obra.folio}${hito && reporte.cantidad ? `: ${reporte.cantidad} ${reporte.cantidad === 1 && hito.unitOne ? hito.unitOne : hito.unit}` : ""}. Espera la confirmación de la interventoría`
    : `Reportó que el ${dateShort(reporte.fecha)} no se trabajó en la obra ${obra.folio}: ${reporte.motivo ?? "sin motivo"}`;
  update((current) => ({
    ...current,
    obras: { ...current.obras, reportes: [...current.obras.reportes.filter((item) => item.id !== reporte.id), reporte] },
    log: [log(obra, who, what), ...current.log],
  }));
}

/**
 * Lo que encontró la interventoría en el sitio. Confirmar no saca plata: si con esto un hito queda completo, lo
 * que sigue es su acta parcial. Devuelve los hitos que quedaron listos para acta.
 */
export function revisar(obra: Obra, reportes: string[], estado: Revision["estado"], por: string, nota?: string, medido?: number): HitoVista[] {
  const antes = vistaObra(obra, readDemo().obras, HOY);
  const revision: Revision = { estado, por, fecha: HOY, ...(nota ? { nota } : {}) };
  // La cantidad medida solo aplica cuando se revisa un folio a la vez; en bloque se recibe lo reportado.
  const nuevas = Object.fromEntries(
    reportes.map((id) => {
      const reportado = antes.reportes.find((item) => item.id === id)?.cantidad ?? 0;
      return [id, estado === "confirmado" ? { ...revision, cantidad: reportes.length === 1 && medido !== undefined ? Math.min(medido, reportado) : reportado } : revision];
    }),
  );
  const despues = vistaObra(obra, { ...readDemo().obras, revisiones: { ...readDemo().obras.revisiones, ...nuevas } }, HOY);
  const listos = despues.hitos.filter((hito) => hito.estado === "por-junta" && antes.hitos.find((item) => item.id === hito.id)?.estado !== "por-junta");
  const cuantos = reportes.length === 1 ? "un reporte" : `${reportes.length} reportes`;
  const lineas = [
    log(
      obra,
      por,
      estado === "confirmado"
        ? `Midió y confirmó en el sitio ${cuantos} de la obra ${obra.folio}${nota ? ` (${nota})` : ""}: el avance comprobado pasó de ${Math.round(antes.comprobado)} % a ${Math.round(despues.comprobado)} %`
        : `Dijo que ${cuantos} de la obra ${obra.folio} no coincide con lo que encontró${nota ? `: ${nota}` : ""}. No cuenta como avance`,
    ),
    ...listos.map((hito) =>
      log(obra, "Tres Llaves", `El hito «${hito.name}» de la obra ${obra.folio} quedó completo y confirmado por la interventoría: le llegó el código a la ${obra.junta.replace(/^Junta/, "junta")} para que confirme`),
    ),
  ];
  update((current) => ({
    ...current,
    obras: { ...current.obras, revisiones: { ...current.obras.revisiones, ...nuevas } },
    log: [...lineas.reverse(), ...current.log],
  }));
  return listos;
}

/**
 * La interventoría aprueba el acta parcial de un hito completo y confirmado: lo recibido por el precio pactado.
 * Sin acta no se puede facturar.
 */
export function aprobarActa(obra: Obra, hitoId: string, por: string): Acta | null {
  const vista = vistaObra(obra, readDemo().obras, HOY);
  const hito = vista.hitos.find((item) => item.id === hitoId);
  if (!hito || hito.estado !== "por-acta") return null;
  const acta: Acta = { id: `${obra.id}-acta-${vista.siguienteActa}`, obra: obra.id, hito: hito.id, numero: vista.siguienteActa, fecha: HOY, por, cantidad: hito.qty, valor: hito.valor };
  update((current) => ({
    ...current,
    obras: { ...current.obras, actas: [...(current.obras.actas ?? []), acta] },
    log: [
      log(obra, por, `Aprobó el acta parcial ${acta.numero} de la obra ${obra.folio}: «${hito.name}», ${hito.qty} ${hito.unit} al precio pactado de ${pesos(hito.precio)}, ${money(acta.valor)}`),
      ...current.log,
    ],
  }));
  return acta;
}

/** El número de una factura electrónica: letras del prefijo y dígitos, como CSJ-0450. */
export const NUMERO_FACTURA = /^[A-Z]{1,4}-?\d{2,8}$/;

/**
 * El contratista presenta la factura de un hito con su acta aprobada. Si cobra lo mismo que el acta, sale el
 * pago; si no, queda frenada y puede presentar otra. Devuelve si salió el pago, o null si no se podía facturar.
 */
export function facturar(obra: Obra, hitoId: string, numero: string, valor: number, who: string): boolean | null {
  const vista = vistaObra(obra, readDemo().obras, HOY);
  const hito = vista.hitos.find((item) => item.id === hitoId);
  const acta = hito?.acta;
  if (!hito || !acta || hito.estado === "girado") return null;
  const factura: FacturaObra = { id: `${obra.id}-${numero}`, obra: obra.id, hito: hito.id, acta: acta.id, numero, fecha: HOY, valor };
  const pasa = igualAlActa(factura, acta);
  const lineas = [
    log(obra, who, `Presentó la factura ${numero} por ${money(valor)} con el acta parcial ${acta.numero} de la obra ${obra.folio}`),
    log(
      obra,
      "Tres Llaves",
      pasa
        ? `La factura ${numero} es igual al acta parcial ${acta.numero}: salió el pago de ${money(acta.valor)} por «${hito.name}»`
        : `Frenó la factura ${numero} de la obra ${obra.folio}: cobra ${money(valor)} y el acta parcial ${acta.numero} es por ${money(acta.valor)}`,
    ),
  ];
  update((current) => ({
    ...current,
    obras: { ...current.obras, facturas: [...(current.obras.facturas ?? []).filter((item) => !(item.obra === obra.id && item.hito === hito.id)), factura] },
    log: [...lineas.reverse(), ...current.log],
  }));
  return pasa;
}

/**
 * La parte de una obra con este código: la que espera a la junta o la que la junta ya confirmó (para decirle que ya
 * se confirmó, no que el código no existe). Una parte que nunca llegó a la junta no tiene código vigente.
 */
export function buscarParte(codigo: string, demo: ObrasDemo = readDemo().obras): { obra: Obra; hito: HitoVista } | undefined {
  const limpio = codigo.replace(/\D/g, "");
  if (!limpio) return undefined;
  for (const obra of OBRAS) {
    const hito = vistaObra(obra, demo, HOY).hitos.find((item) => item.codigo === limpio);
    if (hito && (hito.estado === "por-junta" || hito.junta?.estado === "confirmado")) return { obra, hito };
  }
  return undefined;
}

/**
 * La junta confirma con su código que una parte de la obra está hecha, o dice que no coincide con lo que ve. Con su
 * confirmación la interventoría puede aprobar el acta parcial; sin ella no hay acta ni giro. Devuelve false si la
 * parte no esperaba a la junta (por ejemplo, porque ya confirmó).
 */
export function confirmarJunta(obra: Obra, hitoId: string, estado: Junta["estado"], nota?: string): boolean {
  const hito = vistaObra(obra, readDemo().obras, HOY).hitos.find((item) => item.id === hitoId);
  if (!hito || hito.estado !== "por-junta") return false;
  const junta: Junta = { estado, fecha: HOY, ...(nota ? { nota } : {}) };
  const what =
    estado === "confirmado"
      ? `Confirmó con su código que «${hito.name}» de la obra ${obra.folio} está hecha: la interventoría ya puede aprobar el acta parcial`
      : `Dijo con su código que «${hito.name}» de la obra ${obra.folio} no coincide con lo que ve${nota ? `: ${nota}` : ""}. No hay acta ni giro hasta que confirme`;
  update((current) => ({
    ...current,
    obras: { ...current.obras, juntas: { ...(current.obras.juntas ?? {}), [`${obra.id}:${hito.id}`]: junta } },
    log: [log(obra, obra.junta, what), ...current.log],
  }));
  return true;
}

/**
 * La interventoría o la supervisión de la entidad deja una anotación en la bitácora: algo que el contratista tiene
 * que responder antes de `plazo`. No se borra: se responde y se cierra.
 */
export function anotar(obra: Obra, nota: Pick<Nota, "de" | "para" | "por" | "texto" | "plazo" | "reporte">) {
  const nueva: Nota = { ...nota, id: `${obra.id}-nota-${Date.now().toString(36)}`, obra: obra.id, fecha: HOY };
  const quien = nota.de === "interventoria" ? "la interventoría" : "la supervisión";
  const destino = nota.para === "interventoria" ? "la interventoría" : "el contratista";
  update((current) => ({
    ...current,
    obras: { ...current.obras, notas: [...(current.obras.notas ?? []), nueva] },
    log: [log(obra, nota.por, `Dejó una anotación de ${quien} para ${destino} en la bitácora de la obra ${obra.folio}, para responder antes del ${dateShort(nota.plazo)}: ${nota.texto}`), ...current.log],
  }));
}

/** Quien recibió la anotación la responde. Queda esperando a que quien la escribió la cierre. */
export function responderNota(obra: Obra, id: string, texto: string, por: string) {
  update((current) => ({
    ...current,
    obras: { ...current.obras, respuestas: { ...(current.obras.respuestas ?? {}), [id]: { texto, fecha: HOY, por } } },
    log: [log(obra, por, `Respondió una anotación en la bitácora de la obra ${obra.folio}: ${texto}`), ...current.log],
  }));
}

/** Quien escribió la anotación acepta la respuesta y la cierra. */
export function cerrarNota(obra: Obra, id: string, por: string) {
  update((current) => ({
    ...current,
    obras: { ...current.obras, cierres: { ...(current.obras.cierres ?? {}), [id]: { fecha: HOY, por } } },
    log: [log(obra, por, `Aceptó la respuesta y cerró una anotación de la bitácora de la obra ${obra.folio}`), ...current.log],
  }));
}

/** Alguien de la comunidad, sin cuenta, dice que algo no coincide con lo que ve. */
export function observar(obra: Obra, texto: string) {
  update((current) => ({
    ...current,
    obras: { ...current.obras, observaciones: [{ id: `obs-${Date.now().toString(36)}`, obra: obra.id, at: nowIso(), texto }, ...current.obras.observaciones] },
    log: [log(obra, "Una persona de la comunidad", `Dijo que algo no coincide en la obra ${obra.folio}: ${texto}`), ...current.log],
  }));
}

/** Reduce una foto a lo que cabe en el navegador: máximo 900 px de lado, en JPEG. */
export async function reducirFoto(file: File, lado = 900): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const escala = Math.min(1, lado / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * escala);
  canvas.height = Math.round(bitmap.height * escala);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.7);
}

/** La interventoría firma el informe de la semana y lo entrega a la supervisión. Uno por semana y sin edición. */
export function entregarInforme(obra: Obra, informe: Omit<InformeInterventoria, "id" | "obra" | "fecha">) {
  update((current) => {
    const informes = current.obras.informes ?? [];
    if (informes.some((item) => item.obra === obra.id && item.numero === informe.numero)) return current;
    return {
      ...current,
      obras: { ...current.obras, informes: [...informes, { ...informe, id: `${obra.id}-informe-${informe.numero}`, obra: obra.id, fecha: HOY }] },
      log: [
        log(
          obra,
          informe.por,
          `Firmó y entregó a la supervisión el informe semanal de interventoría n.º ${informe.numero} de la obra ${obra.folio} (del ${dateShort(informe.desde)} al ${dateShort(informe.hasta)}): ${Math.round(informe.comprobado)} % medido frente a ${Math.round(informe.programado)} % del programa`,
        ),
        ...current.log,
      ],
    };
  });
}
