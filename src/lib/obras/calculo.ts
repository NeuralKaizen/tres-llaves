// Todo lo que muestran las pantallas de una obra, calculado. El avance sale de las cantidades confirmadas; cada
// hito tiene un precio pactado en el contrato; la plata de un hito sale cuando la interventoría aprobó su acta
// parcial y la factura del contratista es igual al acta. Los días sin reporte quedan a la vista. Puro.

import { addDays, daysBetween, money } from "@/lib/llaves";
import type { Tone } from "@/lib/ui";

import type { Acta, FacturaObra, Hito, Junta, Obra, ObrasDemo, Observacion, Reporte, Revision } from "./tipos";

export type EstadoReporte = "confirmado" | "pendiente" | "no-coincide";
export type EstadoDia = EstadoReporte | "no-trabajo" | "descanso" | "sin-reporte" | "hoy";

/**
 * En qué va un hito, en el orden en que pasa: sin empezar, en obra, completo y confirmado (falta el acta), con
 * acta aprobada (falta la factura), con una factura que no es igual al acta (frenado) y girado.
 */
/** `por-junta`: completa y confirmada por la interventoría, espera a que la junta confirme con su código. */
export type EstadoHito = "sin-empezar" | "en-obra" | "por-junta" | "por-acta" | "por-factura" | "frenado" | "girado";

/** Con cuántos puntos de atraso frente al plazo se avisa. */
export const ATRASO_AVISO = 5;
/** Con cuántos días seguidos sin reporte se avisa. */
export const SIN_REPORTE_AVISO = 2;

export interface ReporteVista extends Reporte {
  estado: EstadoReporte;
  revision?: Revision;
  hitoName?: string;
  unit?: string;
  unitOne?: string;
}

export interface HitoVista extends Hito {
  /** Lo que vale, en millones: lo pactado en el contrato. */
  valor: number;
  /** El precio unitario pactado, en pesos. */
  precio: number;
  confirmado: number;
  /** Reportado y todavía sin confirmar. */
  pendiente: number;
  /** De 0 a 1, solo lo confirmado. */
  avance: number;
  avanceReportado: number;
  estado: EstadoHito;
  /** Lo que dijo la junta de esta parte, si ya dijo algo. */
  junta?: Junta;
  acta?: Acta;
  /** La última factura que presentó el contratista para este hito. */
  factura?: FacturaObra;
  /** El día en que salió su pago: cuando la factura igual al acta quedó presentada. */
  giradoEl?: string;
}

export interface Alerta {
  id: string;
  tone: Tone;
  titulo: string;
  detalle: string;
}

export interface ObraVista {
  obra: Obra;
  hoy: string;
  reportes: ReporteVista[];
  pendientes: ReporteVista[];
  hitos: HitoVista[];
  /** Todo de 0 a 100. */
  comprobado: number;
  reportado: number;
  girado: number;
  giradoValor: number;
  plazo: { dia: number; transcurrido: number; fin: string };
  dias: { fecha: string; estado: EstadoDia }[];
  /** Días hábiles sin reporte desde que empezó, sin contar hoy. */
  sinReporte: number;
  /** Los días seguidos sin reporte que lleva hasta ayer. */
  racha: number;
  reportoHoy: boolean;
  /** El número que le toca a la próxima acta parcial. */
  siguienteActa: number;
  /** El hito que sigue por pagar. */
  siguiente?: HitoVista;
  observaciones: Observacion[];
  alertas: Alerta[];
}

const esDomingo = (dia: string) => new Date(`${dia}T12:00:00Z`).getUTCDay() === 0;
const redondo = (valor: number) => Math.round(valor * 10) / 10;

/** Una factura solo pasa si cobra exactamente lo del acta: cantidad recibida por precio pactado. */
export const igualAlActa = (factura: Pick<FacturaObra, "valor">, acta: Pick<Acta, "valor">) => Math.abs(factura.valor - acta.valor) < 0.005;

export function vistaObra(obra: Obra, demo: ObrasDemo, hoy: string): ObraVista {
  const revisiones = { ...obra.revisiones, ...demo.revisiones };
  // Lo guardado antes de que existieran actas y facturas no las trae.
  const actas = [...obra.actas, ...(demo.actas ?? []).filter((item) => item.obra === obra.id)];
  const facturas = [...obra.facturas, ...(demo.facturas ?? []).filter((item) => item.obra === obra.id)];
  const reportes: ReporteVista[] = [...obra.reportes, ...demo.reportes.filter((item) => item.obra === obra.id)]
    .map((reporte) => {
      const revision = revisiones[reporte.id];
      const hito = obra.hitos.find((item) => item.id === reporte.hito);
      return { ...reporte, revision, estado: revision?.estado ?? ("pendiente" as const), hitoName: hito?.name, unit: hito?.unit, unitOne: hito?.unitOne };
    })
    .sort((a, b) => b.fecha.localeCompare(a.fecha));

  const hitos: HitoVista[] = obra.hitos.map((hito) => {
    const suyos = reportes.filter((item) => item.hito === hito.id && item.trabajado);
    const suma = (estado: EstadoReporte) => suyos.filter((item) => item.estado === estado).reduce((total, item) => total + (item.cantidad ?? 0), 0);
    const confirmado = Math.min(suma("confirmado"), hito.qty);
    const pendiente = Math.min(suma("pendiente"), hito.qty - confirmado);
    const acta = actas.find((item) => item.hito === hito.id);
    const factura = facturas.filter((item) => item.hito === hito.id).at(-1);
    const pagado = Boolean(acta && factura && igualAlActa(factura, acta));
    const junta = demo.juntas?.[`${obra.id}:${hito.id}`] ?? obra.juntas[hito.id];
    const estado: EstadoHito = pagado
      ? "girado"
      : acta
        ? factura
          ? "frenado"
          : "por-factura"
        : confirmado >= hito.qty
          ? junta?.estado === "confirmado"
            ? "por-acta"
            : "por-junta"
          : suyos.length > 0
            ? "en-obra"
            : "sin-empezar";
    const valor = (obra.valor * hito.peso) / 100;
    return {
      ...hito,
      valor,
      precio: Math.round((valor * 1e6) / hito.qty / 1000) * 1000,
      confirmado,
      pendiente,
      avance: confirmado / hito.qty,
      avanceReportado: (confirmado + pendiente) / hito.qty,
      estado,
      junta,
      acta,
      factura,
      giradoEl: pagado ? factura?.fecha : undefined,
    };
  });

  const comprobado = redondo(hitos.reduce((total, hito) => total + hito.peso * hito.avance, 0));
  const reportado = redondo(hitos.reduce((total, hito) => total + hito.peso * (hito.avanceReportado - hito.avance), 0));
  const girados = hitos.filter((hito) => hito.estado === "girado");
  const girado = girados.reduce((total, hito) => total + hito.peso, 0);

  const dia = daysBetween(obra.inicio, hoy) + 1;
  const plazo = { dia, transcurrido: redondo(Math.min(100, (dia / obra.plazo) * 100)), fin: addDays(obra.inicio, obra.plazo - 1) };

  const porFecha = new Map(reportes.map((item) => [item.fecha, item]));
  const dias: ObraVista["dias"] = [];
  for (let n = 0; n < dia; n += 1) {
    const fecha = addDays(obra.inicio, n);
    const reporte = porFecha.get(fecha);
    const estado: EstadoDia = reporte ? (reporte.trabajado ? reporte.estado : "no-trabajo") : esDomingo(fecha) ? "descanso" : fecha === hoy ? "hoy" : "sin-reporte";
    dias.push({ fecha, estado });
  }
  const sinReporte = dias.filter((item) => item.estado === "sin-reporte").length;
  let racha = 0;
  for (const item of [...dias].reverse()) {
    if (item.estado === "hoy" || item.estado === "descanso") continue;
    if (item.estado !== "sin-reporte") break;
    racha += 1;
  }

  const pendientes = reportes.filter((item) => item.estado === "pendiente").reverse();
  const noCoinciden = reportes.filter((item) => item.estado === "no-coincide");
  const observaciones = demo.observaciones.filter((item) => item.obra === obra.id);
  const atraso = redondo(plazo.transcurrido - comprobado);

  const alertas: Alerta[] = [];
  if (racha >= SIN_REPORTE_AVISO) {
    alertas.push({ id: "racha", tone: "alerta", titulo: `${racha} días seguidos sin reporte`, detalle: "El contratista no ha dicho qué se hizo en la obra. Sin reporte no hay avance que confirmar ni acta que aprobar." });
  }
  for (const hito of hitos.filter((item) => item.estado === "frenado")) {
    alertas.push({
      id: `factura-${hito.id}`,
      tone: "alerta",
      titulo: `La factura ${hito.factura?.numero} no es igual al acta aprobada`,
      detalle: `Cobra ${money(hito.factura?.valor ?? 0)} y el acta parcial ${hito.acta?.numero} de «${hito.name}» es por ${money(hito.acta?.valor ?? 0)}, a los precios pactados. No se gira hasta que llegue una factura igual al acta.`,
    });
  }
  for (const hito of hitos.filter((item) => item.estado === "por-junta")) {
    alertas.push(
      hito.junta?.estado === "no-coincide"
        ? {
            id: `junta-${hito.id}`,
            tone: "alerta",
            titulo: `La junta dice que «${hito.name}» no coincide con lo que ve`,
            detalle: `${hito.junta.nota ? `«${hito.junta.nota}». ` : ""}No hay acta parcial ni giro hasta que la junta confirme. La interventoría tiene que volver a revisarlo.`,
          }
        : {
            id: `junta-${hito.id}`,
            tone: "espera",
            titulo: `«${hito.name}» espera a la junta`,
            detalle: `La interventoría la confirmó completa en el sitio. Falta que la ${obra.junta.replace(/^Junta/, "junta")} confirme con su código: sin eso no hay acta parcial ni giro.`,
          },
    );
  }
  if (noCoinciden.length > 0) {
    alertas.push({
      id: "no-coincide",
      tone: "alerta",
      titulo: `${noCoinciden.length === 1 ? "Un reporte no coincidió" : `${noCoinciden.length} reportes no coincidieron`} con lo que encontró la interventoría`,
      detalle: `Lo que se reportó ${noCoinciden.length === 1 ? "ese día" : "esos días"} no cuenta como avance ni entra en un acta hasta que se corrija.`,
    });
  }
  if (atraso > ATRASO_AVISO) {
    alertas.push({
      id: "atraso",
      tone: "espera",
      titulo: `La obra va ${Math.round(atraso)} puntos atrás del plazo`,
      detalle: `Ya pasó ${Math.round(plazo.transcurrido)} % del plazo y el avance comprobado es ${Math.round(comprobado)} %.`,
    });
  }
  if (observaciones.length > 0) {
    alertas.push({
      id: "observaciones",
      tone: "espera",
      titulo: `${observaciones.length === 1 ? "Una persona de la comunidad dice" : `${observaciones.length} personas de la comunidad dicen`} que algo no coincide`,
      detalle: "La interventoría tiene que revisarlo en su próxima visita.",
    });
  }

  return {
    obra,
    hoy,
    reportes,
    pendientes,
    hitos,
    comprobado,
    reportado,
    girado,
    giradoValor: girados.reduce((total, hito) => total + hito.valor, 0),
    plazo,
    dias,
    sinReporte,
    racha,
    reportoHoy: porFecha.has(hoy),
    siguienteActa: actas.length + 1,
    siguiente: hitos.find((hito) => hito.estado !== "girado"),
    observaciones,
    alertas,
  };
}
