import { PanelShell } from "@/components/shell/panel-shell";

const TABS = [
  { href: "/coordinacion", label: "Hoy", exact: true },
  { href: "/coordinacion/plan", label: "Plan y topes" },
  { href: "/coordinacion/caja", label: "Caja" },
  { href: "/coordinacion/pagos", label: "Pagos" },
  { href: "/coordinacion/giros", label: "Giros" },
  { href: "/coordinacion/proveedores", label: "Proveedores" },
  { href: "/coordinacion/bitacora", label: "Bitácora" },
];

export default function CoordinacionLayout({ children }: { children: React.ReactNode }) {
  return (
    <PanelShell role="coordinacion" tabs={TABS}>
      {children}
    </PanelShell>
  );
}
