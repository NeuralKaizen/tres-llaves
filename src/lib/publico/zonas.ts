// Las zonas de emergencia del terremoto del 10 de agosto de 2026, según los decretos.
// El Decreto 1261 del 19 de agosto declaró la emergencia económica, social y ecológica en 15
// departamentos; el Decreto 1348 del 31 de agosto sacó a Putumayo y sumó a Caquetá y Santander.
// Los decretos cobijan los municipios que la UNGRD reportó afectados en esos departamentos, pero esa
// lista no está publicada como dato abierto: por eso la zona se marca por departamento.

export interface ZonaDepartamento {
  /** Código DANE. */
  codigo: string;
  nombre: string;
  /** La UNGRD lo señaló entre los más afectados. */
  masAfectado: boolean;
}

export const DEPARTAMENTOS_EN_ZONA: ZonaDepartamento[] = [
  { codigo: "05", nombre: "Antioquia", masAfectado: false },
  { codigo: "13", nombre: "Bolívar", masAfectado: false },
  { codigo: "17", nombre: "Caldas", masAfectado: false },
  { codigo: "18", nombre: "Caquetá", masAfectado: false },
  { codigo: "19", nombre: "Cauca", masAfectado: false },
  { codigo: "27", nombre: "Chocó", masAfectado: true },
  { codigo: "25", nombre: "Cundinamarca", masAfectado: false },
  { codigo: "41", nombre: "Huila", masAfectado: false },
  { codigo: "52", nombre: "Nariño", masAfectado: false },
  { codigo: "54", nombre: "Norte de Santander", masAfectado: false },
  { codigo: "63", nombre: "Quindío", masAfectado: false },
  { codigo: "66", nombre: "Risaralda", masAfectado: true },
  { codigo: "68", nombre: "Santander", masAfectado: false },
  { codigo: "70", nombre: "Sucre", masAfectado: false },
  { codigo: "73", nombre: "Tolima", masAfectado: false },
  { codigo: "76", nombre: "Valle del Cauca", masAfectado: true },
];

/** San José del Palmar, Chocó. */
export const EPICENTRO = "27660";

export const SISMO = {
  fecha: "2026-08-10",
  hora: "7:34 a. m.",
  magnitud: 7.4,
};

export interface Decreto {
  numero: string;
  fecha: string;
  que: string;
  url?: string;
}

export const DECRETOS: Decreto[] = [
  {
    numero: "1171 de 2026",
    fecha: "2026-08-12",
    que: "Declara la situación de desastre nacional en los departamentos afectados por el terremoto.",
  },
  {
    numero: "1261 de 2026",
    fecha: "2026-08-19",
    que: "Declara el Estado de Emergencia Económica, Social y Ecológica por 30 días en 15 departamentos.",
    url: "https://actualicese.com/el-gobierno-declara-la-emergencia-economica-en-15-departamentos-por-el-terremoto-mediante-el-decreto-1261/",
  },
  {
    numero: "1348 de 2026",
    fecha: "2026-08-31",
    que: "Modifica la declaratoria: sale Putumayo y entran Caquetá y Santander. Quedan 16 departamentos.",
    url: "https://dapre.presidencia.gov.co/normativa/normativa/DECRETO%20No.%201348%20DEL%2031%20DE%20AGOSTO%20DE%202026%201.pdf",
  },
];

const BY_CODE = new Map(DEPARTAMENTOS_EN_ZONA.map((zona) => [zona.codigo, zona]));

export const enZona = (departamentoCodigo: string) => BY_CODE.has(departamentoCodigo);
export const masAfectado = (departamentoCodigo: string) => BY_CODE.get(departamentoCodigo)?.masAfectado ?? false;
