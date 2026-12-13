import type { TabItem } from "@/components/base/tabs";
import type { Account } from "@/lib/cuentas";
import { obraDelContratista, obrasDe, obrasDeLaEntidad } from "@/lib/obras/datos";
import type { Vista } from "@/lib/vista";

/**
 * El menú de cada panel. Una sola regla para todos: primero lo que te toca hoy, después los pasos de tu
 * proceso en el orden en que pasan, y al final la consulta. Una pestaña sale solo si la cuenta tiene algo ahí.
 */
export function menuDe(account: Account, nit: string | undefined, view: Vista): TabItem[] {
  if (account.role === "coordinacion") {
    return [
      { href: "/coordinacion", label: "Hoy", exact: true },
      {
        href: "/coordinacion/caja",
        label: "La plata",
        sub: [
          { href: "/coordinacion/caja", label: "Lo que entró" },
          { href: "/coordinacion/plan", label: "El reparto por rubros" },
        ],
      },
      {
        href: "/coordinacion/pagos",
        label: "Pagos",
        sub: [
          { href: "/coordinacion/pagos", label: "Todos los pagos" },
          { href: "/coordinacion/giros", label: "Giros sellados" },
        ],
      },
      ...(obrasDe(view.emergencia.id).length > 0 ? [{ href: "/coordinacion/obras", label: "Obras" }] : []),
      { href: "/coordinacion/proveedores", label: "Proveedores" },
      { href: "/coordinacion/bitacora", label: "Bitácora" },
    ];
  }

  if (account.role === "compras") {
    const obras: TabItem[] =
      obrasDeLaEntidad(account.actor, view.emergencia.id).length > 0
        ? [
            {
              href: "/compras/obras",
              label: "Obras",
              sub: [
                { href: "/compras/obras", label: "Seguimiento", exact: true },
                { href: "/compras/obras/bitacora", label: "Bitácora día a día" },
                { href: "/compras/obras/expediente", label: "Expediente" },
              ],
            },
          ]
        : [];
    // El ordenador del gasto firma: no publica, no compara y no asigna. Las convocatorias las consulta.
    if (account.firma) {
      return [
        { href: "/compras", label: "Por firmar", exact: true },
        { href: "/compras/pagos", label: "Pagos" },
        ...obras,
        { href: "/compras/aporte", label: "La plata" },
        { href: "/compras/convocatorias", label: "Convocatorias" },
      ];
    }
    return [
      { href: "/compras", label: "Hoy", exact: true },
      { href: "/compras/aporte", label: "Mi plata" },
      { href: "/compras/comprar", label: "Necesidades" },
      { href: "/compras/convocatorias", label: "Convocatorias" },
      { href: "/compras/pagos", label: "Pagos" },
      ...obras,
      { href: "/compras/proveedores", label: "Proveedores" },
    ];
  }

  if (account.role === "proveedor") {
    // Una empresa que todavía no se inscribe no tiene ofertas ni entregas: ve qué se compra y cómo inscribirse.
    if (!nit || !view.providers.some((provider) => provider.nit === nit)) {
      return [
        { href: "/proveedor", label: "Empieza aquí", exact: true },
        { href: "/proveedor/convocatorias", label: "Qué se está comprando" },
        { href: "/proveedor/empresa", label: "Inscribir mi empresa" },
      ];
    }
    const obra = obraDelContratista(nit);
    const vende = view.pagos.some((pago) => pago.provider?.nit === nit);
    const suministros = [
      { href: "/proveedor/convocatorias", label: "Convocatorias" },
      { href: "/proveedor/postulaciones", label: "Mis ofertas" },
      { href: "/proveedor/entregas", label: "Entregas y facturas" },
    ];
    return [
      { href: "/proveedor", label: "Hoy", exact: true },
      // Quien construye una obra ve primero su obra; las compras de suministros, solo si además vende.
      ...(obra
        ? [
            { href: "/proveedor/obra", label: "Bitácora", exact: true },
            { href: "/proveedor/obra/facturas", label: "Actas y facturas" },
            { href: "/proveedor/obra/expediente", label: "Expediente" },
          ]
        : []),
      ...(!obra || vende ? suministros : []),
      { href: "/proveedor/empresa", label: "Mi empresa" },
    ];
  }

  return [
    { href: "/interventoria", label: "Mi visita", exact: true },
    { href: "/interventoria/actas", label: "Actas" },
    { href: "/interventoria/informe", label: "Informe semanal" },
    { href: "/interventoria/obra", label: "La obra" },
    { href: "/interventoria/expediente", label: "Expediente" },
  ];
}

/** La pestaña del menú a la que pertenece una ruta, para decir a dónde se vuelve. */
export function pestanaDe(items: TabItem[], pathname: string): TabItem | undefined {
  const propia = (item: TabItem) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));
  return items.find((item) => propia(item) || (item.sub ?? []).some(propia));
}
