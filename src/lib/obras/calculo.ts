// Todo lo que muestran las pantallas de una obra, calculado. El avance sale de las cantidades confirmadas; cada
// hito tiene un precio pactado en el contrato; la plata de un hito sale cuando la interventoría aprobó su acta
// parcial y la factura del contratista es igual al acta. Los días sin reporte quedan a la vista. Puro.

import { addDays, dateShort, daysBetween, money } from "@/lib/llaves";
import { sha256 } from "@/lib/motor/cadena";
import type { Tone } from "@/lib/ui";

import type { Acta, FacturaObra, FotoObra, Hito, Junta, Nota, Obra, ObrasDemo, Observacion, Reporte, Revision } from "./tipos";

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
/** Con cuántos días de espera de un folio se avisa que la interventoría va lenta. */
export const REVISION_AVISO = 7;

/** En qué va una anotación: sin respuesta (a tiempo o vencida), respondida y esperando cierre, o cerrada. */
export type EstadoNota = "abierta" | "vencida" | "respondida" | "cerrada";

export interface NotaVista extends Nota {
  estado: EstadoNota;
  /** Días que lleva vencida, si lo está. */
  vencida: number;
  /** El número del folio del que habla. */
  folio?: number;
}

/** Un punto de la curva de avance: lo programado, lo ejecutado y lo girado hasta ese día, de 0 a 100. */
export interface PuntoCurva {
  fecha: string;
  programado: number;
  /** Solo hasta hoy: después no se sabe. */
  comprobado?: number;
  reportado?: number;
  girado?: number;
}

/** El programa de un hito contra lo que pasó. */
export interface Tramo {
  hito: HitoVista;
  /** El primer y el último día con trabajo reportado en este hito. */
  realDesde?: string;
  realHasta?: string;
  /** Días de atraso frente al programa: positivo si terminó o va después de lo pactado. */
  atraso: number;
}

export interface ReporteVista extends Reporte {
  estado: EstadoReporte;
  revision?: Revision;
  hitoName?: string;
  unit?: string;
  unitOne?: string;
  /** El número del folio: consecutivo desde el primer día, sin saltos. */
  folio: number;
  /** La huella del folio, encadenada con la del anterior: si alguien cambia un folio viejo, las que siguen no cuadran. */
  huella: string;
  /** Todas las fotos del día, las nuevas y la de la forma vieja. */
  galeria: FotoObra[];
  /** Lo que cuenta de este folio: lo medido por la interventoría si lo midió, o lo reportado. */
  recibido: number;
  /** Días que lleva esperando a la interventoría, si espera. */
  espera: number;
  /** Las anotaciones que hablan de este folio. */
  notas: NotaVista[];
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
  /** Lo que debía ir hoy según el programa pactado, de 0 a 100. */
  programado: number;
  /** Puntos de atraso (o adelanto, si es negativo) frente al programa. */
  atraso: number;
  curva: PuntoCurva[];
  cronograma: Tramo[];
  notas: NotaVista[];
  /** Las anotaciones que esperan algo: respuesta del contratista o cierre de quien la escribió. */
  notasAbiertas: NotaVista[];
  indicadores: {
    trabajados: number;
    /** Días sin trabajo, con motivo. */
    parados: number;
    /** Personas por día trabajado, en promedio. */
    personal: number;
    incidentes: number;
    fotos: number;
    /** El folio que más lleva esperando a la interventoría, en días. */
    esperaMax: number;
  };
  /** A este ritmo, el día en que terminaría. Sin ritmo reciente no hay proyección. */
  proyeccion?: { fin: string; dias: number };
  /** La última jornada con fotos: lo que ve la ciudadanía. */
  ultimaJornada?: ReporteVista;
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
  const respuestas = demo.respuestas ?? {};
  const cierres = demo.cierres ?? {};
  const notasBase: Nota[] = [...obra.notas, ...(demo.notas ?? []).filter((item) => item.obra === obra.id)];

  // Un reporte de la demo con el mismo día que uno de ejemplo lo reemplaza: un folio por día.
  const porId = new Map<string, Reporte>();
  for (const reporte of [...obra.reportes, ...demo.reportes.filter((item) => item.obra === obra.id)]) porId.set(reporte.id, reporte);
  const enOrden = [...porId.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
  let anterior = sha256(`${obra.id}:${obra.contrato.numero}:${obra.contrato.actaInicio}`);
  const folios = new Map<string, number>();
  enOrden.forEach((reporte, index) => folios.set(reporte.id, index + 1));

  const notas: NotaVista[] = notasBase
    .map((nota) => {
      const respuesta = nota.respuesta ?? respuestas[nota.id];
      const cierre = nota.cierre ?? cierres[nota.id];
      const vencida = respuesta ? 0 : Math.max(0, daysBetween(nota.plazo, hoy));
      const estado: EstadoNota = cierre ? "cerrada" : respuesta ? "respondida" : vencida > 0 ? "vencida" : "abierta";
      return { ...nota, respuesta, cierre, estado, vencida, folio: nota.reporte ? folios.get(nota.reporte) : undefined };
    })
    .sort((a, b) => b.fecha.localeCompare(a.fecha));

  const reportes: ReporteVista[] = enOrden
    .map((reporte, index) => {
      const revision = revisiones[reporte.id];
      const hito = obra.hitos.find((item) => item.id === reporte.hito);
      const galeria: FotoObra[] = [...(reporte.fotos ?? []), ...(reporte.foto ? [{ src: reporte.foto, at: reporte.fotoAt }] : [])];
      // La huella sale de lo escrito y de las fotos (su tamaño y su comienzo), no de la revisión: sella lo que dijo el contratista.
      const sello = JSON.stringify([
        reporte.fecha, reporte.trabajado, reporte.texto, reporte.motivo ?? "", reporte.hito ?? "", reporte.cantidad ?? 0, reporte.personal,
        reporte.maquinaria ?? "", reporte.materiales ?? "", reporte.novedades ?? "", reporte.sst?.incidentes ?? 0, galeria.map((item) => `${item.src.length}:${item.src.slice(-48)}`),
      ]);
      anterior = sha256(`${anterior}|${sello}`);
      const estado = (revision?.estado ?? "pendiente") as EstadoReporte;
      return {
        ...reporte,
        revision,
        estado,
        hitoName: hito?.name,
        unit: hito?.unit,
        unitOne: hito?.unitOne,
        folio: index + 1,
        huella: anterior,
        galeria,
        recibido: revision?.estado === "confirmado" && revision.cantidad !== undefined ? Math.min(revision.cantidad, reporte.cantidad ?? 0) : (reporte.cantidad ?? 0),
        espera: estado === "pendiente" && reporte.trabajado ? Math.max(0, daysBetween(reporte.fecha, hoy)) : 0,
        notas: notas.filter((nota) => nota.reporte === reporte.id),
      };
    })
    .sort((a, b) => b.fecha.localeCompare(a.fecha));

  const hitos: HitoVista[] = obra.hitos.map((hito) => {
    const suyos = reportes.filter((item) => item.hito === hito.id && item.trabajado);
    const suma = (estado: EstadoReporte) => suyos.filter((item) => item.estado === estado).reduce((total, item) => total + item.recibido, 0);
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

  const pendientes = reportes.filter((item) => item.estado === "pendiente" && item.trabajado).reverse();
  const noCoinciden = reportes.filter((item) => item.estado === "no-coincide");
  const observaciones = demo.observaciones.filter((item) => item.obra === obra.id);

  // El programa pactado: cada hito avanza parejo entre su primer y su último día.
  const programadoEl = (dia: string) =>
    redondo(obra.hitos.reduce((total, hito) => total + hito.peso * Math.min(1, Math.max(0, (daysBetween(hito.desde, dia) + 1) / (daysBetween(hito.desde, hito.hasta) + 1))), 0));
  const programado = programadoEl(hoy);
  const atraso = redondo(programado - comprobado);

  // La curva: un punto por semana, y el de hoy. Lo ejecutado cuenta el día en que se hizo, no el día en que se confirmó.
  const ejecutadoEl = (dia: string, estados: EstadoReporte[]) =>
    redondo(
      obra.hitos.reduce((total, hito) => {
        const hecho = reportes.filter((item) => item.hito === hito.id && item.trabajado && item.fecha <= dia && estados.includes(item.estado)).reduce((sum, item) => sum + item.recibido, 0);
        return total + hito.peso * Math.min(1, hecho / hito.qty);
      }, 0),
    );
  const giradoEl = (dia: string) => hitos.filter((hito) => hito.giradoEl && hito.giradoEl <= dia).reduce((total, hito) => total + hito.peso, 0);
  const cortes: string[] = [];
  for (let n = 0; n < obra.plazo; n += 7) cortes.push(addDays(obra.inicio, n));
  if (!cortes.includes(plazo.fin)) cortes.push(plazo.fin);
  if (hoy > obra.inicio && hoy < plazo.fin && !cortes.includes(hoy)) cortes.push(hoy);
  cortes.sort();
  const curva: PuntoCurva[] = cortes.map((fecha) => ({
    fecha,
    programado: programadoEl(fecha),
    ...(fecha <= hoy ? { comprobado: ejecutadoEl(fecha, ["confirmado"]), reportado: ejecutadoEl(fecha, ["confirmado", "pendiente"]), girado: giradoEl(fecha) } : {}),
  }));

  const cronograma: Tramo[] = hitos.map((hito) => {
    const suyos = reportes.filter((item) => item.hito === hito.id && item.trabajado).map((item) => item.fecha).sort();
    const completo = hito.confirmado + hito.pendiente >= hito.qty;
    const realHasta = suyos.at(-1);
    const atrasoHito = completo && realHasta ? daysBetween(hito.hasta, realHasta) : hoy > hito.hasta ? daysBetween(hito.hasta, hoy) : 0;
    return { hito, realDesde: suyos[0], realHasta: completo ? realHasta : suyos.length ? hoy : undefined, atraso: Math.max(0, atrasoHito) };
  });

  const trabajados = reportes.filter((item) => item.trabajado);
  const indicadores = {
    trabajados: trabajados.length,
    parados: reportes.length - trabajados.length,
    personal: trabajados.length ? Math.round(trabajados.reduce((total, item) => total + item.personal, 0) / trabajados.length) : 0,
    incidentes: reportes.reduce((total, item) => total + (item.sst?.incidentes ?? 0), 0),
    fotos: reportes.reduce((total, item) => total + item.galeria.length, 0),
    esperaMax: Math.max(0, ...pendientes.map((item) => item.espera)),
  };

  // La proyección: lo que falta, al ritmo de los últimos 21 días (contando lo reportado).
  const hace21 = addDays(hoy, -21);
  const ritmo = (ejecutadoEl(hoy, ["confirmado", "pendiente"]) - ejecutadoEl(hace21, ["confirmado", "pendiente"])) / 21;
  const falta = 100 - comprobado - reportado;
  const proyeccion = ritmo > 0.05 && falta > 0 ? { fin: addDays(hoy, Math.ceil(falta / ritmo)), dias: daysBetween(plazo.fin, addDays(hoy, Math.ceil(falta / ritmo))) } : undefined;

  const notasAbiertas = notas.filter((nota) => nota.estado !== "cerrada");
  const vencidas = notas.filter((nota) => nota.estado === "vencida");

  const alertas: Alerta[] = [];
  if (racha >= SIN_REPORTE_AVISO) {
    alertas.push({ id: "racha", tone: "alerta", titulo: `${racha} días hábiles seguidos sin folio`, detalle: "El contratista no ha firmado el folio de esos días. Sin folio no hay avance que medir ni acta que aprobar, y esos días ya no se pueden llenar." });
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
  for (const nota of vencidas) {
    alertas.push({
      id: `nota-${nota.id}`,
      tone: "alerta",
      titulo: `Una anotación de la ${nota.de === "interventoria" ? "interventoría" : "supervisión"} lleva ${nota.vencida === 1 ? "un día vencida" : `${nota.vencida} días vencida`} sin respuesta`,
      detalle: `«${nota.texto}» ${nota.para === "interventoria" ? "La interventoría" : "El contratista"} tenía hasta el ${dateShort(nota.plazo)} para responder.`,
    });
  }
  if (indicadores.esperaMax >= REVISION_AVISO) {
    alertas.push({
      id: "revision-lenta",
      tone: "espera",
      titulo: `Hay folios que llevan ${indicadores.esperaMax} días esperando a la interventoría`,
      detalle: "Lo reportado no cuenta como avance hasta que la interventoría lo mida en el sitio. La entidad puede requerirla.",
    });
  }
  if (atraso > ATRASO_AVISO) {
    alertas.push({
      id: "atraso",
      tone: "espera",
      titulo: `La obra va ${Math.round(atraso)} puntos atrás del programa`,
      detalle: `Según el programa pactado, hoy debía ir en ${Math.round(programado)} % y lo comprobado en el sitio es ${Math.round(comprobado)} %.${proyeccion && proyeccion.dias > 0 ? ` A este ritmo terminaría el ${dateShort(proyeccion.fin)}, ${proyeccion.dias} días después del plazo.` : ""}`,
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
    programado,
    atraso,
    curva,
    cronograma,
    notas,
    notasAbiertas,
    indicadores,
    proyeccion,
    ultimaJornada: reportes.find((item) => item.trabajado && item.galeria.length > 0),
  };
}
