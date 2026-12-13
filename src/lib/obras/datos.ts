// La obra de ejemplo del terremoto. Es inventada, como el resto de los datos de la demo: sirve para mostrar cómo
// se lleva la bitácora. Sus reportes diarios se arman desde un calendario corto para no escribirlos uno por uno.

import { foto } from "@/lib/fotos";
import { addDays, daysBetween } from "@/lib/llaves";

import type { Acta, Cuadrilla, Documento, FacturaObra, FotoObra, Hito, Junta, Nota, Obra, Reporte, Revision } from "./tipos";

export const CONTRATISTA_NIT = "900.000.120-9";
export const CONTRATISTA_NAME = "Constructora del San Juan S.A.S.";
export const INTERVENTOR_NAME = "Interventoría de la obra";

/** El lote del puesto de salud, en el barrio Centro de Nóvita. */
const LUGAR = { lat: 4.8551, lng: -76.616 };

const HITOS: Hito[] = [
  { id: "cerramiento", name: "Cerramiento e instalación de la obra", peso: 10, unit: "metros de cerramiento", unitOne: "metro de cerramiento", qty: 120, codigo: "418205", desde: "2026-10-19", hasta: "2026-10-24" },
  { id: "demolicion", name: "Demolición y retiro de escombros", peso: 15, unit: "m³ de escombro", unitOne: "m³ de escombro", qty: 480, codigo: "530917", desde: "2026-10-26", hasta: "2026-11-11" },
  { id: "cimentacion", name: "Cimentación", peso: 25, unit: "zapatas", unitOne: "zapata", qty: 14, codigo: "472913", desde: "2026-11-12", hasta: "2026-11-30" },
  { id: "estructura", name: "Estructura y muros", peso: 30, unit: "m² de estructura", unitOne: "m² de estructura", qty: 320, codigo: "615028", desde: "2026-12-01", hasta: "2027-01-09" },
  { id: "cubierta", name: "Cubierta", peso: 12, unit: "m² de cubierta", unitOne: "m² de cubierta", qty: 320, codigo: "780341", desde: "2027-01-11", hasta: "2027-01-27" },
  { id: "acabados", name: "Acabados y entrega", peso: 8, unit: "m² de acabados", unitOne: "m² de acabados", qty: 320, codigo: "903456", desde: "2027-01-28", hasta: "2027-02-15" },
];

const INICIO = "2026-10-19";
/** El último día con reporte de ejemplo. Después vienen días sin reporte, para que se vea la alerta. */
const ULTIMO_REPORTE = "2026-12-07";
/** La interventoría visita cada jueves y confirma lo reportado hasta ese día. */
const VISITAS = ["2026-10-22", "2026-10-29", "2026-11-05", "2026-11-12", "2026-11-19", "2026-11-26", "2026-12-03"];

const LLUVIA: Record<string, string> = {
  "2026-11-04": "Lluvia fuerte todo el día: no se pudo cargar escombro",
  "2026-11-11": "El río creció y la vía a la escombrera estuvo cerrada",
};
/** Días en que llovió por la tarde pero se trabajó. */
const TARDE_DE_LLUVIA = ["2026-10-27", "2026-11-03", "2026-11-10", "2026-11-18", "2026-11-25", "2026-12-05"];
/**
 * Los días en que se fundió una zapata: las catorce, hasta la visita del 3 de diciembre. Así la cimentación queda
 * completa y confirmada por la interventoría, esperando a la junta.
 */
const FUNDIDAS = [
  "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21", "2026-11-24", "2026-11-25",
  "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03",
];
/** Después de la cimentación empieza la estructura: lo reportado aún no lo confirma la interventoría. */
const FIN_CIMENTACION = "2026-12-03";

export const RESIDENTE = "Ing. Yuliana Mosquera Rentería";
export const RESIDENTE_INTERVENTORIA = "Ing. Darío Palacios Córdoba";
export const SUPERVISOR = "Arq. Leidy Cuesta Hinestroza";

const esDomingo = (dia: string) => new Date(`${dia}T12:00:00Z`).getUTCDay() === 0;

/** Un número fijo para cada día: da variedad a los datos de ejemplo sin que cambien entre una carga y otra. */
const semilla = (dia: string) => Number(dia.slice(8, 10)) * 7 + Number(dia.slice(5, 7)) * 3;

/** Una foto de ejemplo del registro fotográfico: real y de licencia libre, pero de otra obra. */
function ejemplo(id: string, fecha: string, hora: string, pie: string): FotoObra {
  const info = foto(id);
  return { src: info.src, at: `${fecha}T${hora}:00-05:00`, pie, credito: `Foto de ejemplo: ${info.author}, ${info.license}` };
}

/** Lo que cambia de una etapa de la obra a otra. */
interface Etapa {
  hito: string;
  texto: string;
  cantidad: number;
  cuadrilla: Cuadrilla;
  maquinaria: string;
  materiales?: string;
  ambiental?: string;
  fotos: [string, string][];
}

function etapaDe(fecha: string): Etapa {
  if (fecha <= "2026-10-24") {
    return {
      hito: "cerramiento",
      texto: "Cerramiento en teja metálica sobre la carrera 3, campamento, punto de agua y valla informativa de la obra",
      cantidad: 20,
      cuadrilla: { direccion: 2, oficiales: 2, ayudantes: 3, operadores: 1, sst: 0 },
      maquinaria: "Volqueta",
      materiales: "40 tejas de zinc y 24 listones de madera",
      fotos: [["obra-cerramiento", "Frente de trabajo cerrado con polisombra"]],
    };
  }
  if (fecha <= "2026-11-14") {
    return {
      hito: "demolicion",
      texto: "Demolición de muros agrietados del ala norte y cargue de escombro a la escombrera autorizada",
      cantidad: 30,
      cuadrilla: { direccion: 2, oficiales: 2, ayudantes: 4, operadores: 3, sst: 1 },
      maquinaria: "Retroexcavadora y dos volquetas",
      ambiental: "30 m³ de escombro llevados a la escombrera municipal, con 5 recibos de volqueta",
      fotos: [["obra-demolicion", "Cargue de escombro del ala norte"]],
    };
  }
  if (fecha > FIN_CIMENTACION) {
    return {
      hito: "estructura",
      texto: "Armado de columnas del eje A y levante de muros en bloque sobre la cimentación",
      cantidad: 16,
      cuadrilla: { direccion: 2, oficiales: 5, ayudantes: 7, operadores: 1, sst: 1 },
      maquinaria: "Mezcladora y andamios certificados",
      materiales: "600 bloques n.º 5, 20 bultos de cemento y 0,8 t de acero de 1/2″",
      fotos: [
        ["obra-columnas", "Columnas del eje A con el hierro armado"],
        ["obra-muros", "Levante de muros en bloque, costado sur"],
      ],
    };
  }
  const fundida = FUNDIDAS.includes(fecha);
  return fundida
    ? {
        hito: "cimentacion",
        texto: "Se fundió una zapata con concreto de 3.000 psi y se tomaron cilindros de prueba",
        cantidad: 1,
        cuadrilla: { direccion: 2, oficiales: 4, ayudantes: 6, operadores: 1, sst: 1 },
        maquinaria: "Mezcladora y vibrador",
        materiales: "35 bultos de cemento, 4 m³ de arena y 5 m³ de triturado",
        fotos: [
          ["obra-concreto", "Fundida de la zapata del día"],
          ["obra-estructura-2", "Hierro de la zapata siguiente, listo para fundir"],
        ],
      }
    : {
        hito: "cimentacion",
        texto: "Excavación, armado de hierro y formaleta de la zapata siguiente",
        cantidad: 0,
        cuadrilla: { direccion: 2, oficiales: 4, ayudantes: 6, operadores: 1, sst: 1 },
        maquinaria: "Retroexcavadora",
        materiales: "1,2 t de acero de 5/8″",
        fotos: [["obra-excavacion", "Excavación y hierro de la zapata"]],
      };
}

function reporteDe(obra: string, fecha: string): Reporte | null {
  if (esDomingo(fecha)) return null;
  const base = { id: `${obra}-${fecha}`, obra, fecha };
  const firma = { por: RESIDENTE, cargo: "Residente de obra", at: `${fecha}T17:${String(10 + (semilla(fecha) % 45)).padStart(2, "0")}:00-05:00` };
  if (LLUVIA[fecha]) {
    return {
      ...base,
      trabajado: false,
      motivo: LLUVIA[fecha],
      texto: "No se trabajó",
      personal: 0,
      clima: { manana: "lluvia-fuerte", tarde: "lluvia-fuerte" },
      sst: { charla: false, incidentes: 0 },
      firma,
    };
  }
  const etapa = etapaDe(fecha);
  const lluvia = TARDE_DE_LLUVIA.includes(fecha);
  // Un ayudante más o menos según el día: ninguna cuadrilla es idéntica dos días seguidos.
  const cuadrilla = { ...etapa.cuadrilla, ayudantes: etapa.cuadrilla.ayudantes + (semilla(fecha) % 3) - 1 };
  const personal = cuadrilla.direccion + cuadrilla.oficiales + cuadrilla.ayudantes + cuadrilla.operadores + cuadrilla.sst;
  const incidente = fecha === "2026-11-06";
  return {
    ...base,
    trabajado: true,
    texto: etapa.texto,
    hito: etapa.hito,
    cantidad: etapa.cantidad,
    personal,
    cuadrilla,
    maquinaria: etapa.maquinaria,
    ...(etapa.materiales ? { materiales: etapa.materiales } : {}),
    ...(etapa.ambiental ? { ambiental: etapa.ambiental } : {}),
    jornada: { desde: "07:00", hasta: lluvia ? "15:30" : "17:00" },
    clima: { manana: semilla(fecha) % 4 === 0 ? "nublado" : "seco", tarde: lluvia ? "lluvia" : semilla(fecha) % 3 === 0 ? "nublado" : "seco" },
    sst: incidente
      ? { charla: true, incidentes: 1, nota: "Un ayudante se golpeó la mano con escombro. Se atendió en el sitio y se reportó a la ARL; volvió al trabajo al día siguiente" }
      : { charla: true, incidentes: 0 },
    ...(fecha === "2026-11-26" ? { novedades: "Visita de la Secretaría de Salud departamental para revisar la distribución de los consultorios" } : {}),
    ...(lluvia ? { novedades: "Se suspendió a las 3:30 p. m. por lluvia" } : {}),
    lugar: LUGAR,
    fotos: etapa.fotos.map(([id, pie], index) => ejemplo(id, fecha, index === 0 ? "10:40" : "16:05", pie)),
    firma,
  };
}

function armar(obra: string): { reportes: Reporte[]; revisiones: Record<string, Revision> } {
  const reportes: Reporte[] = [];
  const revisiones: Record<string, Revision> = {};
  for (let n = 0; n <= daysBetween(INICIO, ULTIMO_REPORTE); n += 1) {
    const reporte = reporteDe(obra, addDays(INICIO, n));
    if (!reporte) continue;
    reportes.push(reporte);
    const visita = VISITAS.find((dia) => dia >= reporte.fecha);
    if (visita) revisiones[reporte.id] = { estado: "confirmado", por: RESIDENTE_INTERVENTORIA, fecha: visita, ...(reporte.cantidad ? { cantidad: reporte.cantidad } : {}) };
  }
  return { reportes, revisiones };
}

const ID = "obra-salud-novita";
const VALOR = 1200;

/** Los dos hitos que ya se pagaron: acta parcial aprobada en la visita que los completó y factura al día siguiente. */
const PAGADOS = [
  { hito: "cerramiento", acta: "2026-10-29", factura: "CSJ-0412", presentada: "2026-10-30" },
  { hito: "demolicion", acta: "2026-11-19", factura: "CSJ-0431", presentada: "2026-11-20" },
];

const valorDe = (hito: Hito) => (VALOR * hito.peso) / 100;

const GOBERNACION = "Gobernación del Chocó";

/** El expediente de ejemplo: lo que existe antes de mover una piedra, en el orden en que se firma. */
const DOCUMENTOS: Documento[] = [
  {
    id: "estudio-previo",
    name: "Estudio previo y presupuesto oficial",
    fecha: "2026-09-22",
    por: GOBERNACION,
    resumen: "Qué se dañó, qué hay que reconstruir y cuánto cuesta en el mercado: $1.260 M. Contra este presupuesto se compararon las ofertas.",
  },
  {
    id: "disponibilidad",
    name: "Certificado de disponibilidad presupuestal",
    fecha: "2026-09-24",
    por: GOBERNACION,
    resumen: "Certifica que hay $1.260 M libres para esta obra antes de pedir ofertas.",
  },
  {
    id: "ofertas",
    name: "Comparación de ofertas",
    fecha: "2026-10-05",
    por: GOBERNACION,
    resumen: `Se recibieron 3 ofertas y se compararon contra el presupuesto oficial. Se eligió la de ${CONTRATISTA_NAME}, por $1.200 M: 4,8 % menos que el presupuesto oficial.`,
  },
  {
    id: "contrato",
    name: "Contrato de obra 041 de 2026",
    fecha: "2026-10-09",
    por: `${GOBERNACION} y ${CONTRATISTA_NAME}`,
    resumen: "Valor: $1.200 M. Plazo: 120 días. Forma de pago: por hitos, con acta parcial aprobada por la interventoría y factura igual al acta. Sin anticipo.",
  },
  {
    id: "presupuesto",
    name: "Presupuesto de obra pactado",
    fecha: "2026-10-09",
    por: `Anexo del contrato, firmado por ${GOBERNACION} y ${CONTRATISTA_NAME}`,
    resumen: "Las cantidades y los precios de cada hito. Con estos precios se liquidan las actas parciales; no se vuelven a discutir en la factura.",
    tabla: "presupuesto",
  },
  {
    id: "registro",
    name: "Registro presupuestal",
    fecha: "2026-10-13",
    por: GOBERNACION,
    resumen: "Los $1.200 M del contrato quedan separados: no se pueden gastar en otra cosa.",
  },
  {
    id: "poliza",
    name: "Póliza de cumplimiento, aprobada",
    fecha: "2026-10-15",
    por: GOBERNACION,
    resumen: "Cubre el cumplimiento del contrato, la estabilidad de la obra y los salarios de quienes trabajan en ella.",
  },
  {
    id: "acta-inicio",
    name: "Acta de inicio",
    fecha: INICIO,
    por: `${CONTRATISTA_NAME}, ${INTERVENTOR_NAME} y ${GOBERNACION}`,
    resumen: "Desde este día corre el plazo de 120 días y el contratista tiene que reportar cada día hábil.",
  },
];

const ACTAS: Acta[] = PAGADOS.map((item, index) => {
  const hito = HITOS.find((one) => one.id === item.hito) as Hito;
  return { id: `${ID}-acta-${index + 1}`, obra: ID, hito: hito.id, numero: index + 1, fecha: item.acta, por: INTERVENTOR_NAME, cantidad: hito.qty, valor: valorDe(hito) };
});

/** La junta de ejemplo confirmó cada parte pagada el mismo día de la visita que la completó. */
const JUNTAS: Record<string, Junta> = Object.fromEntries(PAGADOS.map((item) => [item.hito, { estado: "confirmado" as const, fecha: item.acta }]));

const FACTURAS: FacturaObra[] = PAGADOS.map((item, index) => ({
  id: `${ID}-${item.factura}`,
  obra: ID,
  hito: item.hito,
  acta: ACTAS[index].id,
  numero: item.factura,
  fecha: item.presentada,
  valor: ACTAS[index].valor,
}));

/**
 * Las anotaciones de ejemplo de la interventoría: dos que el contratista respondió y se cerraron, y una que lleva
 * días vencida sin respuesta, para que se vea qué pasa cuando nadie contesta.
 */
const NOTAS: Nota[] = [
  {
    id: `${ID}-nota-1`,
    obra: ID,
    fecha: "2026-10-29",
    de: "interventoria",
    por: RESIDENTE_INTERVENTORIA,
    texto: "Falta la señalización del cerramiento sobre la carrera 3 y dos trabajadores estaban sin casco en la visita.",
    reporte: `${ID}-2026-10-29`,
    plazo: "2026-10-31",
    respuesta: { texto: "Se instalaron cinta reflectiva y dos señales de peatones. Se entregó dotación completa a los dos trabajadores y queda el acta de entrega.", fecha: "2026-10-30", por: RESIDENTE },
    cierre: { fecha: "2026-11-05", por: RESIDENTE_INTERVENTORIA },
  },
  {
    id: `${ID}-nota-2`,
    obra: ID,
    fecha: "2026-11-26",
    de: "interventoria",
    por: RESIDENTE_INTERVENTORIA,
    texto: "Entregar los resultados de laboratorio de los cilindros de concreto de las zapatas 1 a 8, a 7 días.",
    reporte: `${ID}-2026-11-26`,
    plazo: "2026-12-03",
    respuesta: { texto: "Resultados del laboratorio entregados: promedio de 2.340 psi a 7 días, el 78 % de la resistencia de diseño. Cumplen.", fecha: "2026-12-02", por: RESIDENTE },
    cierre: { fecha: "2026-12-03", por: RESIDENTE_INTERVENTORIA },
  },
  {
    id: `${ID}-nota-3`,
    obra: ID,
    fecha: "2026-12-03",
    de: "interventoria",
    por: RESIDENTE_INTERVENTORIA,
    texto: "Antes de fundir columnas, presentar el certificado de calidad del acero y el plan de armado de la estructura.",
    plazo: "2026-12-09",
  },
];

export const OBRAS: Obra[] = [
  {
    id: ID,
    emergencia: "terremoto-2026",
    folio: "TL-TER-OBRA-01",
    title: "Reconstrucción del puesto de salud de Nóvita",
    objeto: "Demoler la parte que quedó inservible con el terremoto y reconstruir el puesto de salud, de un piso y 320 m².",
    municipio: "Nóvita",
    contratante: GOBERNACION,
    contratanteId: "gobernacion-choco",
    contratista: CONTRATISTA_NIT,
    contratistaName: CONTRATISTA_NAME,
    interventor: INTERVENTOR_NAME,
    residente: RESIDENTE,
    residenteInterventoria: RESIDENTE_INTERVENTORIA,
    supervisor: SUPERVISOR,
    direccion: "Carrera 3 con calle 5, barrio Centro",
    lugar: LUGAR,
    junta: "Junta de Acción Comunal del barrio Centro de Nóvita",
    valor: VALOR,
    contrato: { numero: "041 de 2026", firmado: "2026-10-09", registro: "2026-10-13", actaInicio: INICIO },
    documentos: DOCUMENTOS,
    inicio: INICIO,
    plazo: 120,
    hitos: HITOS,
    ...armar(ID),
    juntas: JUNTAS,
    actas: ACTAS,
    facturas: FACTURAS,
    notas: NOTAS,
  },
];

export const obrasDe = (emergencia: string) => OBRAS.filter((obra) => obra.emergencia === emergencia);
export const obraDelContratista = (nit: string | undefined) => OBRAS.find((obra) => obra.contratista === nit);
export const obrasDeLaEntidad = (actor: string | undefined, emergencia: string) => OBRAS.filter((obra) => obra.contratanteId === actor && obra.emergencia === emergencia);
