// «¿Y si hubiera existido?»: los contratos reales del terremoto que publica SECOP, pasados por las reglas de
// Tres Llaves que se pueden comprobar con datos públicos. Usa los mismos umbrales que la demo (mesa de ofertas
// y tope por trayectoria), no unos hechos para esta página. Es puro y de servidor: lee la foto de 1,5 MB.
//
// Lo que sale son alertas para revisar, no acusaciones: SECOP no lo tiene todo y una empresa puede tener
// experiencia con privados que aquí no se ve.

import trayectoriaJson from "@/data/publico/trayectoria.json";
import { CONCENTRACION_MAX, FRACCIONAMIENTO_COMPRAS, FRACCIONAMIENTO_DIAS, MIN_OFERTAS } from "@/lib/motor/mesa";
import { TOPE_SIN_CONTRATOS, VECES_MAYOR_CONTRATO } from "@/lib/motor/perfil";

import { foto } from "./index";
import type { Contrato, Suma } from "./tipos";

/** Lo que se consultó de un proveedor: su historia en SECOP antes del terremoto y su matrícula. */
export interface Trayectoria {
  documento: string;
  nombre: string;
  /** "directa": de los que más recibieron por contratación directa. "nit-reciente": se miró por tener un NIT nuevo. */
  grupo: "directa" | "nit-reciente";
  contratosPrevios: number;
  /** Pesos, con adiciones. Null si no tenía contratos. */
  mayorPrevio: number | null;
  mayorPrevioFecha: string | null;
  mayorPrevioEntidad: string | null;
  mayorPrevioUrl: string | null;
  /** Fecha de matrícula mercantil según RUES, si se consultó. */
  matricula: string | null;
  camara: string | null;
  /** Activos totales declarados en la última renovación, en pesos, si se consultó. */
  activos: number | null;
}

interface Consultas {
  fuente: string;
  consultado: string;
  hasta: string;
  criterio: string;
  consultas: number;
  proveedores: Trayectoria[];
}

const consultas = trayectoriaJson as Consultas;

/** Cuántos de los que más recibieron por contratación directa se revisan. */
export const REVISADOS_DIRECTA = 12;

const MILLON = 1_000_000;
const dias = (desde: string, hasta: string) => Math.round((Date.parse(`${hasta.slice(0, 10)}T12:00:00Z`) - Date.parse(`${desde.slice(0, 10)}T12:00:00Z`)) / 86_400_000);
const suma = (contratos: Contrato[]): Suma => ({ contratos: contratos.length, valor: contratos.reduce((total, item) => total + item.valor, 0) });

/* ---------- Regla 1: el tope por trayectoria ---------- */

/**
 * El tope de un proveedor por su trayectoria, en pesos, como lo calcula `perfilDesdeCroma`: tres veces su mayor
 * contrato con el Estado, o el mínimo si no tiene ninguno. Aquí la trayectoria se mide hasta la víspera del
 * terremoto. No se aplica el tope máximo por proveedor: ese lo fija cada emergencia según su tamaño.
 */
export function topePorTrayectoria(proveedor: Pick<Trayectoria, "contratosPrevios" | "mayorPrevio">): number {
  const minimo = TOPE_SIN_CONTRATOS * MILLON;
  if (proveedor.contratosPrevios === 0 || !proveedor.mayorPrevio) return minimo;
  return Math.max(VECES_MAYOR_CONTRATO * proveedor.mayorPrevio, minimo);
}

export interface ContratoProbado {
  id: string;
  entidad: string;
  objeto: string;
  valor: number;
  fecha: string;
  modalidad: string;
  url: string | null;
  /** No cabía en lo que le quedaba de tope al proveedor. */
  frenado: boolean;
}

export interface CasoTrayectoria extends Trayectoria {
  /** Lo que recibió por el terremoto, en todos sus contratos. */
  recibido: Suma;
  tope: number;
  /** Por qué ese tope, en una frase. */
  razon: string;
  /** Cuántas veces su mayor contrato previo es lo que recibió. Null si no tenía contratos. */
  veces: number | null;
  /** Días entre la matrícula y el terremoto, si se consultó la matrícula. */
  diasAntes: number | null;
  frenado: Suma;
  contratos: ContratoProbado[];
}

function casoTrayectoria(proveedor: Trayectoria, propios: Contrato[]): CasoTrayectoria {
  const tope = topePorTrayectoria(proveedor);
  const enOrden = [...propios].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.valor - b.valor);
  let usado = 0;
  const contratos = enOrden.map((contrato): ContratoProbado => {
    // Como en la mesa de ofertas: lo que no cabe entero en el tope no se puede asignar.
    const frenado = usado + contrato.valor > tope;
    if (!frenado) usado += contrato.valor;
    return { id: contrato.id, entidad: contrato.entidad, objeto: contrato.objeto, valor: contrato.valor, fecha: contrato.fecha, modalidad: contrato.modalidad, url: contrato.url, frenado };
  });
  const recibido = suma(propios);
  const frenados = contratos.filter((item) => item.frenado);
  return {
    ...proveedor,
    nombre: propios[0]?.proveedor ?? proveedor.nombre,
    recibido,
    tope,
    razon:
      proveedor.contratosPrevios === 0 || !proveedor.mayorPrevio
        ? "Sin contratos previos con el Estado en SECOP"
        : `${VECES_MAYOR_CONTRATO} veces su mayor contrato previo con el Estado`,
    veces: proveedor.mayorPrevio ? recibido.valor / proveedor.mayorPrevio : null,
    diasAntes: proveedor.matricula ? dias(proveedor.matricula, foto.desde) : null,
    frenado: { contratos: frenados.length, valor: frenados.reduce((total, item) => total + item.valor, 0) },
    contratos,
  };
}

/* ---------- Regla 2: compra partida ---------- */

export interface CasoPartida extends Suma {
  entidad: string;
  proveedor: string;
  desde: string;
  hasta: string;
  ids: string[];
}

/** La misma entidad le contrata al mismo proveedor tres veces o más en siete días. */
function comprasPartidas(contratos: Contrato[]): CasoPartida[] {
  const pares = new Map<string, Contrato[]>();
  for (const contrato of contratos) {
    if (!contrato.documentoProveedor) continue;
    const key = `${contrato.entidad}|${contrato.documentoProveedor}`;
    pares.set(key, [...(pares.get(key) ?? []), contrato]);
  }
  const casos: CasoPartida[] = [];
  for (const lista of pares.values()) {
    if (lista.length < FRACCIONAMIENTO_COMPRAS) continue;
    const enOrden = [...lista].sort((a, b) => a.fecha.localeCompare(b.fecha));
    const marcados = new Set<Contrato>();
    enOrden.forEach((primero, index) => {
      const ventana = enOrden.slice(index).filter((item) => dias(primero.fecha, item.fecha) < FRACCIONAMIENTO_DIAS);
      if (ventana.length >= FRACCIONAMIENTO_COMPRAS) ventana.forEach((item) => marcados.add(item));
    });
    if (marcados.size === 0) continue;
    const items = enOrden.filter((item) => marcados.has(item));
    casos.push({ ...suma(items), entidad: items[0].entidad, proveedor: items[0].proveedor, desde: items[0].fecha, hasta: items[items.length - 1].fecha, ids: items.map((item) => item.id) });
  }
  return casos.sort((a, b) => b.valor - a.valor);
}

/* ---------- El resultado ---------- */

export interface Prueba {
  corte: string;
  desde: string;
  total: Suma;
  /** No habrían podido asignarse así: superan el tope por trayectoria del proveedor. */
  frenado: Suma & { proveedores: number };
  /** Lo que recibieron, en total, los proveedores a los que se les revisó la trayectoria. */
  revisado: Suma & { proveedores: number };
  /** Habrían pedido una justificación escrita y pública, sin contar los ya frenados. */
  justificacion: Suma;
  trayectoria: {
    regla: string;
    topeSinContratos: number;
    veces: number;
    casos: CasoTrayectoria[];
    /** De los que más recibieron por contratación directa, los que no se alcanzaron a consultar. */
    sinConsultar: string[];
    fuente: string;
    consultado: string;
    criterio: string;
  };
  sinComparacion: Suma & { regla: string; urgencia: Suma; minOfertas: number };
  partida: Suma & { regla: string; casos: CasoPartida[]; compras: number; dias: number };
  concentracion: { regla: string; max: number; mayor: { proveedor: string; parte: number } | null; supera: boolean };
  /** Reglas de Tres Llaves que no se pueden probar con lo que publica SECOP. */
  noSePuede: { regla: string; porque: string }[];
}

let cache: Prueba | null = null;

export function prueba(): Prueba {
  if (cache) return cache;
  const contratos = foto.contratos.filter((item) => item.clase === "sismo");
  const total = suma(contratos);
  const porProveedor = new Map<string, Contrato[]>();
  for (const contrato of contratos) {
    if (!contrato.documentoProveedor) continue;
    porProveedor.set(contrato.documentoProveedor, [...(porProveedor.get(contrato.documentoProveedor) ?? []), contrato]);
  }

  /* Trayectoria: los que más recibieron por contratación directa, más los de NIT reciente que se consultaron */
  const directoDe = (lista: Contrato[]) => lista.filter((item) => item.directo).reduce((sum, item) => sum + item.valor, 0);
  const masDirecta = [...porProveedor.entries()]
    .map(([documento, lista]) => ({ documento, nombre: lista[0].proveedor, directo: directoDe(lista) }))
    .sort((a, b) => b.directo - a.directo)
    .slice(0, REVISADOS_DIRECTA);
  const consultado = (documento: string) => consultas.proveedores.find((item) => item.documento === documento);
  const sinConsultar = masDirecta.filter((item) => !consultado(item.documento)).map((item) => item.nombre);
  const revisar = [
    ...masDirecta.flatMap((item) => consultado(item.documento) ?? []),
    ...consultas.proveedores.filter((item) => item.grupo === "nit-reciente" && !masDirecta.some((top) => top.documento === item.documento)),
  ];
  const casos = revisar
    .filter((item) => porProveedor.has(item.documento))
    .map((item) => casoTrayectoria(item, porProveedor.get(item.documento) ?? []))
    .sort((a, b) => b.frenado.valor - a.frenado.valor || b.recibido.valor - a.recibido.valor);
  const frenados = new Set(casos.flatMap((caso) => caso.contratos.filter((item) => item.frenado).map((item) => item.id)));
  const conFreno = casos.filter((caso) => caso.frenado.contratos > 0);

  /* Sin comparación de ofertas y compra partida: piden justificación */
  const directos = contratos.filter((item) => item.directo);
  const partidas = comprasPartidas(contratos);
  const enPartida = new Set(partidas.flatMap((caso) => caso.ids));
  const piden = contratos.filter((item) => !frenados.has(item.id) && (item.directo || enPartida.has(item.id)));

  /* Concentración: ningún proveedor con más de 40 % de la emergencia */
  const mayor = [...porProveedor.values()]
    .map((lista) => ({ proveedor: lista[0].proveedor, parte: total.valor > 0 ? suma(lista).valor / total.valor : 0 }))
    .sort((a, b) => b.parte - a.parte)[0];

  cache = {
    corte: foto.corte,
    desde: foto.desde,
    total,
    frenado: { ...suma(contratos.filter((item) => frenados.has(item.id))), proveedores: conFreno.length },
    revisado: { contratos: casos.reduce((sum, caso) => sum + caso.recibido.contratos, 0), valor: casos.reduce((sum, caso) => sum + caso.recibido.valor, 0), proveedores: casos.length },
    justificacion: suma(piden),
    trayectoria: {
      regla: `Un proveedor puede recibir en una emergencia hasta ${VECES_MAYOR_CONTRATO} veces su mayor contrato con el Estado. Si no ha tenido ninguno, hasta $${TOPE_SIN_CONTRATOS} millones. Lo que pase de ahí no se asigna sin que una persona lo revise.`,
      topeSinContratos: TOPE_SIN_CONTRATOS * MILLON,
      veces: VECES_MAYOR_CONTRATO,
      casos,
      sinConsultar,
      fuente: consultas.fuente,
      consultado: consultas.consultado,
      criterio: consultas.criterio,
    },
    sinComparacion: {
      ...suma(directos),
      regla: `Con menos de ${MIN_OFERTAS} ofertas no hay con qué comparar: se puede asignar, pero dejando la razón por escrito, a la vista de todos.`,
      urgencia: suma(directos.filter((item) => item.urgencia)),
      minOfertas: MIN_OFERTAS,
    },
    partida: {
      contratos: enPartida.size,
      valor: partidas.reduce((sum, caso) => sum + caso.valor, 0),
      regla: `Si la misma entidad le compra al mismo proveedor ${FRACCIONAMIENTO_COMPRAS} veces o más en ${FRACCIONAMIENTO_DIAS} días, puede ser una compra partida: pide justificación.`,
      casos: partidas,
      compras: FRACCIONAMIENTO_COMPRAS,
      dias: FRACCIONAMIENTO_DIAS,
    },
    concentracion: {
      regla: `Ningún proveedor debería quedarse con más del ${Math.round(CONCENTRACION_MAX * 100)} % de lo contratado en la emergencia sin una justificación.`,
      max: CONCENTRACION_MAX,
      mayor: mayor ?? null,
      supera: Boolean(mayor && mayor.parte > CONCENTRACION_MAX),
    },
    noSePuede: [
      { regla: "Precio contra la mediana", porque: "SECOP publica el valor del contrato, no el precio por unidad." },
      { regla: "Recibido de la comunidad", porque: "Nadie publica si lo comprado llegó, ni cuánto llegó." },
      { regla: "Cupo por rubro", porque: "Los contratos no dicen a qué necesidad del territorio responden." },
      { regla: "Factura electrónica", porque: "La factura de cada pago no es pública." },
    ],
  };
  return cache;
}
