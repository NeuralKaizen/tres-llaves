import { PanelShell } from "@/components/shell/panel-shell";

const TABS = [
  { href: "/compras", label: "Hoy", exact: true },
  { href: "/compras/comprar", label: "Comprar" },
  { href: "/compras/convocatorias", label: "Convocatorias y ofertas" },
  { href: "/compras/proveedores", label: "Proveedores" },
  { href: "/compras/pagos", label: "Mis pagos" },
  { href: "/compras/obras", label: "Obras" },
  { href: "/compras/aporte", label: "Mi aporte" },
];

// El ordenador del gasto firma: no ve publicar, comparar ni asignar.
const TABS_FIRMA = [
  { href: "/compras", label: "Por firmar", exact: true },
  { href: "/compras/pagos", label: "Los pagos" },
  { href: "/compras/obras", label: "Obras" },
  { href: "/compras/aporte", label: "El aporte" },
];

export default function ComprasLayout({ children }: { children: React.ReactNode }) {
  return (
    <PanelShell role="compras" tabs={TABS} tabsFirma={TABS_FIRMA}>
      {children}
    </PanelShell>
  );
}
