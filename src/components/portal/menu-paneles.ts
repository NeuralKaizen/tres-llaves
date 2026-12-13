// El menú de los paneles que viven fuera de /portal (la obra, la interventoría y la coordinación), dicho en el
// formato de la barra del portal: así todos los perfiles usan la misma barra y el mismo diseño.

import { BookOpen, Building2, ClipboardCheck, FileText, FolderOpen, Gavel, HardHat, House, ReceiptText, ScrollText, Send, Truck, Wallet, type LucideIcon } from "lucide-react";

import type { TabItem } from "@/components/base/tabs";
import { findAccount, perfilDe, PERFILES, type Account } from "@/lib/cuentas";
import { menuDe } from "@/lib/menus";
import { obraDelContratista } from "@/lib/obras/datos";
import { findCuenta, PERFILES_PORTAL, perfilDe as perfilPortal } from "@/lib/portal/cuentas";
import type { Vista } from "@/lib/vista";

import type { ItemMenu, Quien } from "./barra";
import { seccionesDe } from "./secciones";

const ICONOS: [string, LucideIcon][] = [
  ["/obra/facturas", ReceiptText],
  ["/expediente", FolderOpen],
  ["/interventoria/actas", ReceiptText],
  ["/interventoria/informe", FileText],
  ["/interventoria/obra", HardHat],
  ["/interventoria", ClipboardCheck],
  ["/proveedor/obra", BookOpen],
  ["/obras", HardHat],
  ["/caja", Wallet],
  ["/aporte", Wallet],
  ["/pagos", ReceiptText],
  ["/proveedores", Building2],
  ["/empresa", Building2],
  ["/bitacora", ScrollText],
  ["/convocatorias", Gavel],
  ["/postulaciones", Send],
  ["/entregas", Truck],
];

const iconoDe = (href: string): LucideIcon => ICONOS.find(([parte]) => href.includes(parte))?.[1] ?? House;

const item = (tab: TabItem): ItemMenu => ({ href: tab.href, label: tab.label, exact: tab.exact, icon: iconoDe(tab.href), ...(tab.sub ? { sub: tab.sub } : {}) });

/** Las secciones de obra de una cuenta del portal: se suman a su menú y abren la obra con la misma barra. */
export function obraEnElMenu(cuenta: string, nit: string | undefined, view: Vista): ItemMenu[] {
  const account = findAccount(cuenta);
  return account ? menuDe(account, nit, view).filter((tab) => tab.href.includes("/obra")).map(item) : [];
}

/**
 * El menú de un panel con la barra del portal. Quien tiene cuenta en el portal ve el menú del portal más su obra;
 * quien no (el contratista de obra, la interventoría, la coordinación) ve el de su panel.
 */
export function menuDelPanel(account: Account, nit: string | undefined, view: Vista): ItemMenu[] {
  const cuenta = findCuenta(account.id);
  if (!cuenta) return menuDe(account, nit, view).map(item);
  return [...seccionesDe(cuenta).map((seccion) => ({ href: seccion.href, label: seccion.label, icon: seccion.icon, exact: seccion.exact })), ...obraEnElMenu(account.id, nit, view)];
}

/** Quién entró a un panel: su papel y lo que le toca, en una línea, como en el portal. */
export function quienEnElPanel(account: Account, nit: string | undefined, name: string): Quien {
  const base = { name, cambiar: "/portal", salida: "/portal" };
  const cuenta = findCuenta(account.id);
  if (cuenta) {
    const perfil = PERFILES_PORTAL[perfilPortal(cuenta)];
    return { ...base, papel: perfil.name, llave: perfil.llave, llaveQue: perfil.llaveQue };
  }
  if (account.role === "interventoria") {
    return { ...base, papel: "Interventoría", llave: "Lo que mides es el avance", llaveQue: "Sin tu medición en el sitio no hay acta, y sin acta no hay giro de la obra." };
  }
  if (account.role === "coordinacion") {
    return { ...base, papel: "Coordinación", llave: "Decides lo frenado", llaveQue: "No giras llaves: fijas los topes y decides los pagos que una regla frenó." };
  }
  if (nit && obraDelContratista(nit)) {
    return { ...base, papel: "Contratista de obra", llave: "Tu llave: Datos", llaveQue: "La giras con el folio de cada día firmado y una factura igual al acta." };
  }
  return { ...base, papel: PERFILES[perfilDe(account)].name, llave: "Tu llave: Datos", llaveQue: "La giras con una factura que cuadra con la orden. Sin ella no te pagan." };
}
