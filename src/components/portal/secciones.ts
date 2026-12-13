import { Building2, Gavel, House, Inbox, MapPin, ReceiptText, Settings, Signature, Store, Wallet, type LucideIcon } from "lucide-react";

import { perfilDe, type Cuenta, type Perfil, type Rol } from "@/lib/portal/cuentas";

/** Lo que se cuenta al lado de una sección: lo que te toca, tus pagos, tus proveedores o tus convocatorias. */
export type Conteo = "pendiente" | "pagos" | "proveedores" | "convocatorias";

export interface Seccion {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Activa solo en su ruta exacta, no en las de abajo. */
  exact?: boolean;
  /** El número que lleva al lado. El de lo pendiente se pinta de maíz: te toca. */
  conteo?: Conteo;
}

const pagos = (rol: Rol): Seccion => ({ href: `/portal/${rol}/pagos`, label: "Pagos", icon: ReceiptText, conteo: "pagos" });

/**
 * El menú de cada perfil, con la regla de los paneles: primero lo que te toca hoy, después los pasos de tu proceso
 * en el orden en que pasan y al final la consulta. Quien compra y el ordenador del gasto comparten rutas: la
 * portada de cada uno es distinta y el ordenador no ve lo que solo sirve para comprar.
 */
export const SECCIONES: Record<Perfil, Seccion[]> = {
  compra: [
    { href: "/portal/ejecutor", label: "Hoy", icon: House, exact: true, conteo: "pendiente" },
    { href: "/portal/ejecutor/cupo", label: "Mi cupo", icon: Wallet },
    { href: "/portal/ejecutor/necesidades", label: "Necesidades", icon: MapPin },
    { href: "/portal/ejecutor/convocatorias", label: "Convocatorias", icon: Gavel, conteo: "convocatorias" },
    pagos("ejecutor"),
    { href: "/portal/ejecutor/proveedores", label: "Proveedores", icon: Building2, conteo: "proveedores" },
  ],
  ordenador: [
    { href: "/portal/ejecutor", label: "Por firmar", icon: Signature, exact: true, conteo: "pendiente" },
    pagos("ejecutor"),
    { href: "/portal/ejecutor/cupo", label: "El cupo", icon: Wallet },
    { href: "/portal/ejecutor/convocatorias", label: "Convocatorias", icon: Gavel, conteo: "convocatorias" },
  ],
  financiador: [
    { href: "/portal/financiador", label: "Pendiente", icon: Inbox, exact: true, conteo: "pendiente" },
    { href: "/portal/financiador/plata", label: "Mi plata", icon: Wallet },
    pagos("financiador"),
  ],
  proveedor: [
    { href: "/portal/proveedor", label: "Pendiente", icon: Inbox, exact: true, conteo: "pendiente" },
    { href: "/portal/proveedor/vender", label: "Vender", icon: Store },
    pagos("proveedor"),
  ],
};

export const seccionesDe = (cuenta: Cuenta) => SECCIONES[perfilDe(cuenta)];

export const cuentaDe = (rol: Rol): Seccion => ({ href: `/portal/${rol}/cuenta`, label: "Configuración", icon: Settings });

export function isActive(pathname: string, seccion: Seccion) {
  return seccion.exact ? pathname === seccion.href : pathname === seccion.href || pathname.startsWith(`${seccion.href}/`);
}
