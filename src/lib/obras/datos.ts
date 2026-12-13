// La obra de ejemplo del terremoto. Es inventada, como el resto de los datos de la demo: sirve para mostrar cómo
// se lleva la bitácora. Sus reportes diarios se arman desde un calendario corto para no escribirlos uno por uno.

import { addDays, daysBetween } from "@/lib/llaves";

import type { Acta, Documento, FacturaObra, Hito, Junta, Obra, Reporte, Revision } from "./tipos";

export const CONTRATISTA_NIT = "900.000.120-9";
export const CONTRATISTA_NAME = "Constructora del San Juan S.A.S.";
export const INTERVENTOR_NAME = "Interventoría de la obra";

const HITOS: Hito[] = [
  { id: "cerramiento", name: "Cerramiento e instalación de la obra", peso: 10, unit: "metros de cerramiento", unitOne: "metro de cerramiento", qty: 120, codigo: "418205" },
  { id: "demolicion", name: "Demolición y retiro de escombros", peso: 15, unit: "m³ de escombro", unitOne: "m³ de escombro", qty: 480, codigo: "530917" },
  { id: "cimentacion", name: "Cimentación", peso: 25, unit: "zapatas", unitOne: "zapata", qty: 14, codigo: "472913" },
  { id: "estructura", name: "Estructura y muros", peso: 30, unit: "m² de estructura", unitOne: "m² de estructura", qty: 320, codigo: "615028" },
  { id: "cubierta", name: "Cubierta", peso: 12, unit: "m² de cubierta", unitOne: "m² de cubierta", qty: 320, codigo: "780341" },
  { id: "acabados", name: "Acabados y entrega", peso: 8, unit: "m² de acabados", unitOne: "m² de acabados", qty: 320, codigo: "903456" },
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

const esDomingo = (dia: string) => new Date(`${dia}T12:00:00Z`).getUTCDay() === 0;

function reporteDe(obra: string, fecha: string): Reporte | null {
  if (esDomingo(fecha)) return null;
  const base = { id: `${obra}-${fecha}`, obra, fecha };
  if (LLUVIA[fecha]) return { ...base, trabajado: false, motivo: LLUVIA[fecha], texto: "No se trabajó", personal: 0 };
  if (fecha <= "2026-10-24") {
    return { ...base, trabajado: true, texto: "Cerramiento en teja metálica, campamento y punto de agua para la obra", hito: "cerramiento", cantidad: 20, personal: 8, maquinaria: "Volqueta" };
  }
  if (fecha <= "2026-11-14") {
    return { ...base, trabajado: true, texto: "Demolición de muros agrietados y cargue de escombro a la escombrera autorizada", hito: "demolicion", cantidad: 30, personal: 12, maquinaria: "Retroexcavadora y dos volquetas" };
  }
  if (fecha > FIN_CIMENTACION) {
    return { ...base, trabajado: true, texto: "Armado de columnas y levante de muros en bloque sobre la cimentación", hito: "estructura", cantidad: 16, personal: 16, maquinaria: "Mezcladora y andamios" };
  }
  const fundida = FUNDIDAS.includes(fecha);
  return {
    ...base,
    trabajado: true,
    texto: fundida ? "Se fundió una zapata con concreto de 3.000 psi y se tomaron cilindros de prueba" : "Excavación, armado de hierro y formaleta de la zapata siguiente",
    hito: "cimentacion",
    cantidad: fundida ? 1 : 0,
    personal: 14,
    maquinaria: fundida ? "Mezcladora y vibrador" : "Retroexcavadora",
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
    if (visita) revisiones[reporte.id] = { estado: "confirmado", por: INTERVENTOR_NAME, fecha: visita };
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
  },
];

export const obrasDe = (emergencia: string) => OBRAS.filter((obra) => obra.emergencia === emergencia);
export const obraDelContratista = (nit: string | undefined) => OBRAS.find((obra) => obra.contratista === nit);
export const obrasDeLaEntidad = (actor: string | undefined, emergencia: string) => OBRAS.filter((obra) => obra.contratanteId === actor && obra.emergencia === emergencia);
