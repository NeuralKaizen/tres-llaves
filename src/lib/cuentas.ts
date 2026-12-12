// Las cuentas de ejemplo para entrar. El ingreso es simulado: basta con elegir una.

import type { EmergenciaId } from "@/lib/datos";

export type Role = "coordinacion" | "compras" | "proveedor";

export interface Account {
  id: string;
  role: Role;
  name: string;
  /** Lo que hace esta cuenta, en una línea. */
  detail: string;
  /** El actor que aporta y compra, para las cuentas de compras. */
  actor?: string;
  /** El NIT, para las cuentas de proveedor. Sin NIT: una empresa que todavía no se inscribe. */
  nit?: string;
  emergencias: EmergenciaId[];
}

export const ROLES: Record<Role, { name: string; question: string; home: string }> = {
  coordinacion: { name: "Coordinación", question: "Fijo prioridades y topes, y decido los pagos frenados", home: "/coordinacion" },
  compras: { name: "Quien compra", question: "Aporto plata y compro lo que el territorio necesita", home: "/compras" },
  proveedor: { name: "Proveedor", question: "Vendo a la emergencia y quiero saber cuándo me pagan", home: "/proveedor" },
};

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
    detail: "Aporta y compra en las tres emergencias",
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
    id: "fundacion-pacifico",
    role: "compras",
    actor: "fundacion-pacifico",
    name: "Fundación Manos del Pacífico",
    detail: "Ejecuta su aporte y las donaciones de personas",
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
    id: "empresa-nueva",
    role: "proveedor",
    name: "Una empresa que aún no se inscribe",
    detail: "Inscríbela y mira con qué tope queda",
    emergencias: ["terremoto-2026", "mojana-2026"],
  },
];

export const findAccount = (id: string) => ACCOUNTS.find((account) => account.id === id);
