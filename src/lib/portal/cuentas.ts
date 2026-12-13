// Las cuentas del portal: quien pone la plata (financiador), quien compra con ella (ejecutor) y quien vende
// (proveedor). La junta no tiene cuenta: confirma con el código que le llega al celular.

import type { EmergenciaId } from "@/lib/datos";

export type Rol = "financiador" | "ejecutor" | "proveedor";

export interface Cuenta {
  id: string;
  rol: Rol;
  name: string;
  /** Lo que hace esta cuenta, en una línea. */
  detail: string;
  /** El actor de los datos, para financiadores y ejecutores. */
  actor?: string;
  /** El NIT, para proveedores. Sin NIT: una empresa que todavía no se inscribe. */
  nit?: string;
  /**
   * El ordenador del gasto de un ejecutor: firma las órdenes de lo que eligió la otra cuenta de su entidad, y no
   * publica ni elige ofertas. Quien elige y quien firma son siempre dos cuentas distintas.
   */
  firma?: boolean;
  emergencias: EmergenciaId[];
}

export const ROLES_PORTAL: Record<Rol, { name: string; plural: string; llave: string; llaveQue: string; home: string; que: string }> = {
  financiador: {
    name: "Financiador",
    plural: "Financiadores",
    llave: "Firmas las excepciones",
    llaveQue: "No giras llaves: firmas las compras que salen de la regla, con una segunda firma.",
    home: "/portal/financiador",
    que: "Pone la plata, delega el cupo y firma las compras que salen de la regla",
  },
  ejecutor: {
    name: "Ejecutor",
    plural: "Ejecutores",
    llave: "Tu llave: Cupo",
    llaveQue: "La giras cuando firmas una orden. Sin ella no sale ningún pago de tus compras.",
    home: "/portal/ejecutor",
    que: "Compran lo que el territorio necesita. Una cuenta elige la oferta y otra, el ordenador del gasto, firma la orden",
  },
  proveedor: {
    name: "Proveedor",
    plural: "Proveedores",
    llave: "Tu llave: Datos",
    llaveQue: "La giras con una factura que cuadra con la orden. Sin ella no te pagan.",
    home: "/portal/proveedor",
    que: "Vende a la emergencia y factura lo que entregó",
  },
};

export const CUENTAS: Cuenta[] = [
  {
    id: "fondo",
    rol: "financiador",
    name: "Fondo nacional de la emergencia",
    actor: "fondo",
    detail: "Delega cupo en las gobernaciones y reparte la plata por rubro",
    emergencias: ["terremoto-2026", "mojana-2026", "atrato-2025"],
  },
  {
    id: "cooperacion",
    rol: "financiador",
    name: "Cooperación internacional",
    actor: "cooperacion",
    detail: "Delega cupo en la Fundación Manos del Pacífico y en la Gobernación del Chocó",
    emergencias: ["terremoto-2026", "atrato-2025"],
  },
  {
    id: "empresas",
    rol: "financiador",
    name: "Alianza Empresarial por el Chocó",
    actor: "empresas",
    detail: "Sus aportes los ejecuta la Fundación Manos del Pacífico",
    emergencias: ["terremoto-2026"],
  },
  {
    id: "gobernacion-choco",
    rol: "ejecutor",
    name: "Gobernación del Chocó",
    actor: "gobernacion-choco",
    detail: "Compra con cupo del Fondo nacional y con plata propia. Elige las ofertas; no firma",
    emergencias: ["terremoto-2026", "atrato-2025"],
  },
  {
    id: "gobernacion-choco-ordenador",
    rol: "ejecutor",
    name: "Ordenador del gasto de la Gobernación del Chocó",
    actor: "gobernacion-choco",
    firma: true,
    detail: "Firma las órdenes de lo que eligió la Gobernación. No elige ofertas",
    emergencias: ["terremoto-2026", "atrato-2025"],
  },
  {
    id: "fundacion-pacifico",
    rol: "ejecutor",
    name: "Fundación Manos del Pacífico",
    actor: "fundacion-pacifico",
    detail: "Compra con cupo de Cooperación, de la Alianza y con plata propia. Elige las ofertas; no firma",
    emergencias: ["terremoto-2026"],
  },
  {
    id: "fundacion-pacifico-ordenador",
    rol: "ejecutor",
    name: "Representante legal de la Fundación Manos del Pacífico",
    actor: "fundacion-pacifico",
    firma: true,
    detail: "Firma las órdenes de lo que eligió la Fundación. No elige ofertas",
    emergencias: ["terremoto-2026"],
  },
  {
    id: "rio-sipi",
    rol: "proveedor",
    name: "Distribuidora Río Sipí S.A.S.",
    nit: "900.000.101-1",
    detail: "Vende agua potable",
    emergencias: ["terremoto-2026"],
  },
  {
    id: "drogueria-andagueda",
    rol: "proveedor",
    name: "Droguería Andágueda S.A.S.",
    nit: "900.000.103-3",
    detail: "Vende botiquines",
    emergencias: ["terremoto-2026"],
  },
  {
    id: "empresa-nueva",
    rol: "proveedor",
    name: "Una empresa que aún no se inscribe",
    detail: "Inscríbela y mira con qué tope queda",
    emergencias: ["terremoto-2026", "mojana-2026"],
  },
];

export const findCuenta = (id: string | undefined) => (id ? CUENTAS.find((cuenta) => cuenta.id === id) : undefined);

/** La cuenta que firma las órdenes de un ejecutor: su ordenador del gasto. */
export const firmanteDe = (actor: string) => CUENTAS.find((cuenta) => cuenta.firma && cuenta.actor === actor);
/** La cuenta que elige las ofertas de un ejecutor. */
export const compradorDe = (actor: string) => CUENTAS.find((cuenta) => cuenta.rol === "ejecutor" && !cuenta.firma && cuenta.actor === actor);

/**
 * Los perfiles, como en los paneles: el ejecutor tiene dos cuentas, quien compra y el ordenador del gasto. Cada uno
 * tiene su menú y su forma de girar la llave de Cupo.
 */
export type Perfil = "compra" | "ordenador" | "financiador" | "proveedor";

export const perfilDe = (cuenta: Pick<Cuenta, "rol" | "firma">): Perfil => (cuenta.rol === "ejecutor" ? (cuenta.firma ? "ordenador" : "compra") : cuenta.rol);

export const PERFILES_PORTAL: Record<Perfil, { name: string; llave: string; llaveQue: string }> = {
  compra: {
    name: "Quien compra",
    llave: "Armas la orden",
    llaveQue: "Publicas lo que falta y eliges la oferta. La llave de Cupo la gira tu ordenador del gasto al firmar.",
  },
  ordenador: {
    name: "Ordenador del gasto",
    llave: "Tu llave: Cupo",
    llaveQue: "La giras cuando firmas una orden. No firmas la de una oferta que elegiste tú.",
  },
  financiador: { name: ROLES_PORTAL.financiador.name, llave: ROLES_PORTAL.financiador.llave, llaveQue: ROLES_PORTAL.financiador.llaveQue },
  proveedor: { name: ROLES_PORTAL.proveedor.name, llave: ROLES_PORTAL.proveedor.llave, llaveQue: ROLES_PORTAL.proveedor.llaveQue },
};

const CORTAS = new Set(["de", "del", "la", "las", "los", "el", "y", "que", "por", "una", "un"]);

/** Las iniciales de una cuenta, para el avatar: "Gobernación del Chocó" da "GC" y "Fondo nacional", "FN". */
export function iniciales(name: string): string {
  const words = name.split(/\s+/).filter((word) => !CORTAS.has(word.toLowerCase()) && /^\p{L}/u.test(word));
  return (words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2)).toUpperCase();
}
