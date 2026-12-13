// La bitácora de una obra de reconstrucción, en el orden en que pasa de verdad: los precios se pactan en el
// contrato antes de empezar; el contratista reporta cada día; la interventoría confirma en el sitio y aprueba el
// acta parcial de cada hito; la factura se presenta con esa acta y solo entonces sale la plata.

import type { EmergenciaId } from "@/lib/datos";

/**
 * Una parte de la obra con precio fijo pactado en el contrato. Se paga cuando la interventoría aprueba su acta
 * parcial y la factura es igual al acta. Los pesos de todos los hitos suman 100.
 */
export interface Hito {
  id: string;
  name: string;
  /** Qué parte del valor de la obra se paga con este hito, de 0 a 100. */
  peso: number;
  /** En qué se mide: "m³ de escombro", "zapatas". */
  unit: string;
  /** La unidad en singular, si se puede reportar de a una: "zapata". */
  unitOne?: string;
  /** Cuánto hay que ejecutar para completarlo. */
  qty: number;
  /**
   * El código de seis números con que la junta confirma esta parte. En la plataforma real le llega por SMS cuando la
   * interventoría la confirma completa; en la demo lo ve quien contrata y la interventoría.
   */
  codigo?: string;
  /** El programa de obra pactado: entre qué días se debía ejecutar esta parte, AAAA-MM-DD. */
  desde: string;
  hasta: string;
}

/** El estado del tiempo de media jornada. La lluvia fuerte justifica no trabajar. */
export type Clima = "seco" | "nublado" | "lluvia" | "lluvia-fuerte";

/** Quiénes estuvieron en la obra, por oficio. La suma es el personal del día. */
export interface Cuadrilla {
  /** Residente de obra y maestro. */
  direccion: number;
  oficiales: number;
  ayudantes: number;
  /** Operadores de maquinaria y conductores. */
  operadores: number;
  /** Inspector de seguridad y salud en el trabajo. */
  sst: number;
}

/** Una foto del registro fotográfico del día. */
export interface FotoObra {
  /** La ruta de una foto de ejemplo o la foto reducida, guardada en este navegador. */
  src: string;
  /** Cuándo se subió. */
  at?: string;
  /** Qué muestra. */
  pie?: string;
  /** De quién es, si es una foto de ejemplo con licencia libre. */
  credito?: string;
}

/** Seguridad y salud en el trabajo: lo mínimo que una bitácora pública tiene que decir cada día. */
export interface Sst {
  /** Si se dio la charla de seguridad antes de empezar. */
  charla: boolean;
  /** Accidentes o incidentes del día. Cero también se escribe. */
  incidentes: number;
  nota?: string;
}

/** El reporte de un día, escrito por el contratista. */
export interface Reporte {
  id: string;
  obra: string;
  /** El día del reporte, AAAA-MM-DD. */
  fecha: string;
  /** Si ese día se trabajó. Si no, `motivo` dice por qué. */
  trabajado: boolean;
  motivo?: string;
  texto: string;
  /** El hito en el que se trabajó y cuánto se ejecutó ese día, en la unidad del hito. */
  hito?: string;
  cantidad?: number;
  personal: number;
  maquinaria?: string;
  /** La foto, reducida y guardada en este navegador. */
  foto?: string;
  /** Cuándo se subió la foto. */
  fotoAt?: string;
  lugar?: { lat: number; lng: number };
  /** La jornada: a qué hora se empezó y a qué hora se terminó. */
  jornada?: { desde: string; hasta: string };
  clima?: { manana: Clima; tarde: Clima };
  /** El personal por oficio. `personal` es la suma. */
  cuadrilla?: Cuadrilla;
  /** Materiales que entraron a la obra ese día. */
  materiales?: string;
  sst?: Sst;
  /** A dónde fue el escombro o qué se hizo con los residuos. */
  ambiental?: string;
  /** Visitas, instrucciones recibidas, cualquier cosa fuera de lo normal. */
  novedades?: string;
  /** El registro fotográfico del día. `foto` es la forma vieja, de una sola. */
  fotos?: FotoObra[];
  /** Quién firma el folio y cuándo: desde ahí no se edita ni se borra. */
  firma?: { por: string; cargo: string; at: string };
}

/** Lo que dijo quien confirma: quien reporta no confirma. */
export interface Revision {
  estado: "confirmado" | "no-coincide";
  por: string;
  /** El día de la visita, AAAA-MM-DD. */
  fecha: string;
  nota?: string;
  /** Lo que la interventoría midió en el sitio, en la unidad del hito. Si es menos que lo reportado, solo eso cuenta. */
  cantidad?: number;
}

/**
 * Una anotación de la interventoría o de la supervisión de la entidad en la bitácora: algo que el contratista tiene
 * que responder antes de una fecha. Se cierra cuando quien la escribió acepta la respuesta. No se borra.
 */
export interface Nota {
  id: string;
  obra: string;
  /** El día en que se escribió, AAAA-MM-DD. */
  fecha: string;
  de: "interventoria" | "supervision";
  /** A quién le toca responder. Sin este campo, al contratista. La supervisión también puede requerir a la interventoría. */
  para?: "contratista" | "interventoria";
  por: string;
  texto: string;
  /** El folio del que habla, si habla de uno. */
  reporte?: string;
  /** Hasta cuándo tiene para responder quien la recibe, AAAA-MM-DD. */
  plazo: string;
  respuesta?: NotaRespuesta;
  cierre?: NotaCierre;
}

export interface NotaRespuesta {
  texto: string;
  fecha: string;
  por: string;
}

export interface NotaCierre {
  fecha: string;
  por: string;
}

/** El contrato: lo que se firmó antes de mover una piedra. Los precios pactados son los de los hitos. */
export interface Contrato {
  numero: string;
  firmado: string;
  /** Cuándo quedó separada la plata del contrato (registro presupuestal). */
  registro: string;
  actaInicio: string;
}

/** Un documento del expediente del contrato que se firmó antes de empezar la obra. */
export interface Documento {
  id: string;
  name: string;
  fecha: string;
  /** Quién lo expide o lo firma. */
  por: string;
  /** Qué dice, en una o dos frases. */
  resumen: string;
  /** El presupuesto pactado se muestra como tabla, con los hitos del contrato. */
  tabla?: "presupuesto";
}

/**
 * Lo que dijo la junta de acción comunal sobre una parte de la obra, con el código que le llegó. Es la tercera llave
 * de la obra: sin su confirmación no hay acta parcial ni giro.
 */
export interface Junta {
  estado: "confirmado" | "no-coincide";
  /** El día, AAAA-MM-DD. */
  fecha: string;
  /** Lo que la junta dice que ve, si no coincide. */
  nota?: string;
}

/** El acta parcial de obra de un hito: la aprueba la interventoría cuando todo lo del hito está confirmado. */
export interface Acta {
  id: string;
  obra: string;
  hito: string;
  numero: number;
  fecha: string;
  por: string;
  /** Lo que se recibe, en la unidad del hito. */
  cantidad: number;
  /** Cantidad por precio pactado, en millones. */
  valor: number;
}

/** La factura que el contratista presenta con un acta aprobada. */
export interface FacturaObra {
  id: string;
  obra: string;
  hito: string;
  acta: string;
  numero: string;
  fecha: string;
  /** Lo que cobra, en millones. */
  valor: number;
}

/** Lo que dice alguien de la comunidad, sin cuenta. */
export interface Observacion {
  id: string;
  obra: string;
  at: string;
  texto: string;
}

export interface Obra {
  id: string;
  emergencia: EmergenciaId;
  folio: string;
  title: string;
  objeto: string;
  municipio: string;
  /** Quién contrata y paga, y su id de actor. */
  contratante: string;
  contratanteId: string;
  /** El NIT del contratista. */
  contratista: string;
  contratistaName: string;
  interventor: string;
  /** Quién firma los folios por el contratista y quién los revisa por la interventoría. */
  residente: string;
  residenteInterventoria: string;
  /** Quién le hace seguimiento al contrato por la entidad. */
  supervisor: string;
  /** Dónde queda la obra. */
  direccion: string;
  lugar: { lat: number; lng: number };
  /** La junta de acción comunal del barrio de la obra: confirma cada parte con su código. */
  junta: string;
  /** El valor del contrato, en millones. */
  valor: number;
  contrato: Contrato;
  /** Lo que se firmó antes de empezar, en orden. Las actas parciales y las facturas se suman solas. */
  documentos: Documento[];
  inicio: string;
  /** El plazo, en días calendario. */
  plazo: number;
  hitos: Hito[];
  reportes: Reporte[];
  revisiones: Record<string, Revision>;
  /** Lo que ya dijo la junta en los datos de ejemplo, por hito. */
  juntas: Record<string, Junta>;
  actas: Acta[];
  facturas: FacturaObra[];
  /** Las anotaciones de la interventoría y de la supervisión en los datos de ejemplo. */
  notas: Nota[];
}

/** Lo que se hace en la demo sobre las obras de ejemplo. */
/** El informe semanal que la interventoría firma y entrega a la supervisión. Las cifras salen de la bitácora. */
export interface InformeInterventoria {
  id: string;
  obra: string;
  /** La semana de obra, contando desde el acta de inicio. */
  numero: number;
  desde: string;
  hasta: string;
  /** Lo único que escribe la interventoría. */
  concepto: string;
  por: string;
  /** El día en que se firmó, AAAA-MM-DD. */
  fecha: string;
  /** La obra al firmar, de 0 a 100. */
  comprobado: number;
  programado: number;
  girado: number;
}

export interface ObrasDemo {
  reportes: Reporte[];
  revisiones: Record<string, Revision>;
  observaciones: Observacion[];
  actas: Acta[];
  facturas: FacturaObra[];
  /** Lo que dijo la junta en la demo, por `obra:hito`. Lo guardado antes de las juntas no lo trae. */
  juntas?: Record<string, Junta>;
  /** Anotaciones nuevas, y las respuestas y cierres de cualquier anotación, por su id. */
  notas?: Nota[];
  respuestas?: Record<string, NotaRespuesta>;
  cierres?: Record<string, NotaCierre>;
  /** Los informes semanales que firmó la interventoría en la demo. */
  informes?: InformeInterventoria[];
}

export const OBRAS_VACIO: ObrasDemo = { reportes: [], revisiones: {}, observaciones: [], actas: [], facturas: [], juntas: {}, notas: [], respuestas: {}, cierres: {}, informes: [] };
