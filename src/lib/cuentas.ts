// Las cuentas de ejemplo para entrar. El ingreso es simulado: basta con elegir una.

import type { EmergenciaId } from "@/lib/datos";

export type Role = "coordinacion" | "compras" | "proveedor" | "interventoria";

export interface Account {
  id: string;
  role: Role;
  name: string;
  /** Lo que hace esta cuenta, en una línea. */
  detail: string;
  /** El actor que aporta y compra, para las cuentas de compras. */
  actor?: string;
  /**
   * El ordenador del gasto de ese actor: firma el cupo de lo que otra persona asignó, y no puede publicar ni
   * asignar. Quien asigna y quien aprueba son siempre dos cuentas distintas.
   */
  firma?: boolean;
  /** El NIT, para las cuentas de proveedor. Sin NIT: una empresa que todavía no se inscribe. */
  nit?: string;
  /** A dónde cae al entrar, si no es la portada de su panel. */
  home?: string;
  emergencias: EmergenciaId[];
}

export const ROLES: Record<Role, { name: string; question: string; home: string }> = {
  coordinacion: { name: "Coordinación", question: "Fijo prioridades y topes, y decido los pagos frenados", home: "/coordinacion" },
  compras: { name: "Quien compra", question: "Aporto plata y compro lo que el territorio necesita", home: "/compras" },
  proveedor: { name: "Proveedor", question: "Vendo a la emergencia y quiero saber cuándo me pagan", home: "/proveedor" },
  interventoria: { name: "Interventoría", question: "Confirmo en el sitio el avance que reporta el contratista; no pago ni contrato", home: "/interventoria" },
};

/**
 * Los perfiles con los que se entra. El ordenador del gasto usa el panel de compras de su entidad (mismo `role`),
 * pero es un perfil aparte: firma lo que otra cuenta asignó, y no publica ni asigna.
 */
export type Perfil = Role | "ordenador";

export const PERFILES: Record<Perfil, { name: string; question: string; home: string }> = {
  ...ROLES,
  ordenador: { name: "Ordenador del gasto", question: "Firmo el cupo de lo que asignó mi equipo; no asigno", home: "/compras" },
};

/** El orden en /entrar, de a dos: quien asigna al lado de quien aprueba, y luego quien fija las reglas y quien vende. */
export const PERFIL_ORDER: Perfil[] = ["compras", "ordenador", "coordinacion", "proveedor", "interventoria"];

export const perfilDe = (account: Pick<Account, "role" | "firma">): Perfil => (account.firma ? "ordenador" : account.role);

export const ACCOUNTS: Account[] = [
  {
    id: "coordinacion",
    role: "coordinacion",
    name: "Coordinación de la emergencia",
    detail: "Prioriza las necesidades, fija los topes y decide los pagos frenados",
    emergencias: ["terremoto-2026", "mojana-2026", "atrato-2025"],
  },
  {
    id: "fondo",
    role: "compras",
    actor: "fondo",
    name: "Fondo nacional de la emergencia",
    detail: "Aporta, publica y asigna en las tres emergencias. No firma el cupo",
    emergencias: ["terremoto-2026", "mojana-2026", "atrato-2025"],
  },
  {
    id: "fondo-ordenador",
    role: "compras",
    actor: "fondo",
    firma: true,
    name: "Ordenador del gasto del Fondo nacional",
    detail: "Firma el cupo de lo que asignó la cuenta de compras del Fondo. No asigna",
    emergencias: ["terremoto-2026", "mojana-2026", "atrato-2025"],
  },
  {
    id: "gobernacion-choco",
    role: "compras",
    actor: "gobernacion-choco",
    name: "Gobernación del Chocó",
    detail: "Aporta y compra en el terremoto y en el Atrato",
    emergencias: ["terremoto-2026", "atrato-2025"],
  },
  {
    id: "gobernacion-choco-ordenador",
    role: "compras",
    actor: "gobernacion-choco",
    firma: true,
    name: "Ordenador del gasto de la Gobernación del Chocó",
    detail: "Firma el cupo de lo que asignó la cuenta de compras de la Gobernación. No asigna",
    emergencias: ["terremoto-2026", "atrato-2025"],
  },
  {
    id: "fundacion-pacifico",
    role: "compras",
    actor: "fundacion-pacifico",
    name: "Fundación Manos del Pacífico",
    detail: "Ejecuta su aporte y las donaciones de personas",
    emergencias: ["terremoto-2026"],
  },
  {
    id: "fundacion-pacifico-ordenador",
    role: "compras",
    actor: "fundacion-pacifico",
    firma: true,
    name: "Representante legal de la Fundación Manos del Pacífico",
    detail: "Firma el cupo de lo que asignó la cuenta de compras de la Fundación. No asigna",
    emergencias: ["terremoto-2026"],
  },
  {
    id: "cooperacion",
    role: "compras",
    actor: "cooperacion",
    name: "Cooperación internacional",
    detail: "Aporta por convenio y compra en el terremoto y en el Atrato",
    emergencias: ["terremoto-2026", "atrato-2025"],
  },
  {
    id: "cooperacion-ordenador",
    role: "compras",
    actor: "cooperacion",
    firma: true,
    name: "Oficial de programa de Cooperación internacional",
    detail: "Firma el cupo de lo que asignó la cuenta de compras de Cooperación. No asigna",
    emergencias: ["terremoto-2026", "atrato-2025"],
  },
  {
    id: "rio-sipi",
    role: "proveedor",
    nit: "900.000.101-1",
    name: "Distribuidora Río Sipí S.A.S.",
    detail: "Vende agua potable. Validada desde el día 4 del terremoto",
    emergencias: ["terremoto-2026"],
  },
  {
    id: "drogueria-andagueda",
    role: "proveedor",
    nit: "900.000.103-3",
    name: "Droguería Andágueda S.A.S.",
    detail: "Vende botiquines. Tiene una entrega que espera su factura",
    emergencias: ["terremoto-2026"],
  },
  {
    id: "constructora-san-juan",
    role: "proveedor",
    nit: "900.000.120-9",
    home: "/proveedor/obra",
    name: "Constructora del San Juan S.A.S.",
    detail: "Reconstruye el puesto de salud de Nóvita. Reporta cada día el avance de la obra",
    emergencias: ["terremoto-2026"],
  },
  {
    id: "interventoria-obra",
    role: "interventoria",
    name: "Interventoría de la obra",
    detail: "Visita la obra de Nóvita y confirma lo que reportó el contratista",
    emergencias: ["terremoto-2026"],
  },
  {
    id: "empresa-nueva",
    role: "proveedor",
    name: "Una empresa que aún no se inscribe",
    detail: "Inscríbela y mira con qué tope queda",
    emergencias: ["terremoto-2026", "mojana-2026"],
  },
];

export const findAccount = (id: string) => ACCOUNTS.find((account) => account.id === id);

/** La cuenta que firma el cupo de un actor: su ordenador del gasto. */
export const firmanteDe = (actor: string) => ACCOUNTS.find((account) => account.firma && account.actor === actor);
